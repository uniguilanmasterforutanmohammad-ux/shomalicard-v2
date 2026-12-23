import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../../common/prisma/prisma.service";
import { SecretCryptoService } from "../../../common/crypto/secret-crypto.service";
import { RedisService } from "../../../common/redis/redis.service";
import { normalizeIranMobile } from "../../../common/utils/phone";
import { Prisma, OrderStatus } from "../../../generated/prisma/client";
import { CancelShipmentDto } from "../dto/cancel-shipment.dto";
import { CreateShipmentDto } from "../dto/create-shipment.dto";
import { QuoteDeliveryDto } from "../dto/quote-delivery.dto";
import { UpdateDeliverySettingDto } from "../dto/update-delivery-setting.dto";
import { StoreService } from "../store.service";
import {
  RahyabCredentials,
  RahyabRequestError,
  rahyabRequest,
  verifyRahyabWebhook,
} from "./rahyab.client";
import {
  RAHYAB_SCOPES,
  RAHYAB_WEBHOOK_EVENTS,
  RahyabPartnerConfig,
  RahyabPartnerError,
  deprovisionBusiness,
  provisionBusiness,
  readRotatedKey,
  rotatePartnerKey,
  rotatePartnerWebhookSecret,
} from "./rahyab.partner";

export const RAHYAB_VEHICLE_LABELS: Record<string, string> = {
  MOTORCYCLE: "موتور",
  VAN: "وانت",
};

export const RAHYAB_STATUS_LABELS: Record<string, string> = {
  PENDING: "در انتظار زمان‌بندی",
  SEARCHING_COURIER: "در جست‌وجوی سفیر",
  ASSIGNED: "سفیر تخصیص یافت",
  PICKED_UP: "تحویل به سفیر",
  DELIVERED: "تحویل‌شده",
  CANCELED: "لغوشده",
  FAILED: "ناموفق",
};

interface RahyabCity {
  id: string;
  name: string;
  slug?: string;
  province?: string;
  centerLat?: number;
  centerLng?: number;
}

interface RahyabQuote {
  price?: number;
  currency?: string;
  distanceMeters?: number;
  durationSeconds?: number;
  city?: { id: string; name: string };
}

interface RahyabOrder {
  id: string;
  trackingCode?: string;
  status?: string;
  price?: number;
  currency?: string;
  externalOrderId?: string | null;
  city?: string | { name?: string };
  cityId?: string;
  courier?: { fullName?: string; phone?: string } | null;
  updatedAt?: string;
}

interface RahyabWebhookBody {
  event?: string;
  timestamp?: string;
  data?: RahyabOrder & { city?: string; currency?: string };
}

@Injectable()
export class StoreDeliveryService {
  private readonly logger = new Logger(StoreDeliveryService.name);
  private syncing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: StoreService,
    private readonly crypto: SecretCryptoService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {}

  private defaultBaseUrl(): string {
    return this.config.get<string>("delivery.rahyabBaseUrl") ??
      "https://delivery.shomalicard.ir/api/v1";
  }

  private webhookUrl(token: string): string {
    const base = (
      this.config.get<string>("delivery.publicBaseUrl") ?? "https://shomalicard.ir"
    ).replace(/\/+$/, "");
    return `${base}/api/store/delivery/webhook/${token}`;
  }

  // ---------------------------------------------------------------- settings

  async getSetting(userId: string) {
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const owner = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return {
      ...this.presentSetting(setting),
      ownerEmail: owner?.email ?? null,
    };
  }

  async updateSetting(userId: string, dto: UpdateDeliverySettingDto) {
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);

    const data: Prisma.StoreDeliverySettingUpdateInput = {};
    if (dto.baseUrl !== undefined) {
      data.baseUrl = dto.baseUrl.trim().replace(/\/+$/, "");
    }
    if (dto.apiKey !== undefined) {
      data.apiKeyCiphertext = this.crypto.encrypt(dto.apiKey.trim());
    }
    if (dto.signingSecret !== undefined) {
      data.signingSecretCiphertext = this.crypto.encrypt(dto.signingSecret.trim());
    }
    if (dto.webhookSecret !== undefined) {
      data.webhookSecretCiphertext = this.crypto.encrypt(
        dto.webhookSecret.trim(),
      );
    }
    if (dto.isEnabled !== undefined) {
      data.isEnabled = dto.isEnabled;
    }

    const updated = await this.prisma.storeDeliverySetting.update({
      where: { id: setting.id },
      data,
    });
    return this.presentSetting(updated);
  }

  // ------------------------------------------------------- partner provisioning

  private partnerConfig(): RahyabPartnerConfig {
    const baseUrl = this.config.get<string>("delivery.partnerBaseUrl") ?? "";
    const partnerKey = this.config.get<string>("delivery.partnerKey") ?? "";
    if (!partnerKey) {
      throw new ServiceUnavailableException(
        "اتصال خودکار به رهیاب پیکربندی نشده است؛ کلیدها را به‌صورت دستی وارد کنید یا با مدیر سیستم تماس بگیرید",
      );
    }
    return { baseUrl, partnerKey };
  }

  /**
   * Rahyab links the business user to an email so the owner can sign in with
   * email OTP later. Missing email is allowed (phone login still works) but an
   * invalid one is rejected before we call out.
   */
  private normalizeOwnerEmail(raw: string | null | undefined): string | undefined {
    const value = (raw ?? "").trim().toLowerCase();
    if (!value) {
      return undefined;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      throw new BadRequestException(
        "ایمیل حساب کاربری معتبر نیست؛ ابتدا آن را اصلاح کنید تا اتصال به رهیاب انجام شود",
      );
    }
    return value;
  }

  /** Caps partner calls per store owner so a stuck UI cannot hammer Rahyab. */
  private async assertPartnerRate(userId: string) {
    const key = `delivery-partner:${userId}`;
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, 60);
    }
    if (count > 10) {
      throw new HttpException(
        "تعداد درخواست‌های اتصال بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * One-click connect: asks Rahyab to provision the business, issue an API key
   * and register this store's webhook, then stores the returned secrets
   * encrypted and verifies the connection.
   */
  async connectStore(userId: string) {
    await this.assertPartnerRate(userId);
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const phone = normalizeIranMobile(store.phone ?? "");
    if (!phone) {
      throw new BadRequestException(
        "برای اتصال خودکار، ابتدا شماره تماس معتبر فروشگاه را در تنظیمات فروشگاه وارد کنید",
      );
    }
    const owner = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    const ownerEmail = this.normalizeOwnerEmail(owner?.email);

    const config = this.partnerConfig();
    const result = await this.callPartner(() =>
      provisionBusiness(config, {
        externalRef: store.id,
        name: store.name,
        phone,
        ...(ownerEmail ? { email: ownerEmail } : {}),
        webhookUrl: this.webhookUrl(setting.webhookToken),
        events: [...RAHYAB_WEBHOOK_EVENTS],
        scopes: [...RAHYAB_SCOPES],
      }),
    );

    if (!result.apiKey?.key || !result.apiKey.signingSecret) {
      // Already provisioned: Rahyab only backfills the owner email here, so
      // repeat calls are safe and keep the existing key untouched.
      const current = await this.prisma.storeDeliverySetting.findUnique({
        where: { id: setting.id },
        select: {
          apiKeyCiphertext: true,
          signingSecretCiphertext: true,
          webhookSecretCiphertext: true,
        },
      });
      if (current?.apiKeyCiphertext && current.signingSecretCiphertext) {
        return this.finishProvisioning(userId, store.id, {
          businessId: result.businessId,
          alreadyProvisioned: true,
          webhookRegistered: Boolean(current.webhookSecretCiphertext),
          emailSynced: Boolean(ownerEmail),
        });
      }
      throw new ConflictException(
        "این فروشگاه قبلاً در رهیاب ثبت شده است؛ برای دریافت کلید جدید «اتصال مجدد» را بزنید",
      );
    }

    // An adopted business may already have an active webhook, in which case
    // Rahyab does not return its secret. Rotate it so we can verify signatures.
    let webhookSecret = result.webhook?.secret;
    if (!webhookSecret) {
      const current = await this.prisma.storeDeliverySetting.findUnique({
        where: { id: setting.id },
        select: { webhookSecretCiphertext: true },
      });
      if (!current?.webhookSecretCiphertext) {
        try {
          const rotated = await rotatePartnerWebhookSecret(config, store.id);
          webhookSecret = rotated.secret;
        } catch (error) {
          this.logger.warn(
            `Webhook secret rotation skipped for store ${store.id}: ${(error as Error).message}`,
          );
        }
      }
    }

    await this.prisma.storeDeliverySetting.update({
      where: { id: setting.id },
      data: {
        baseUrl: this.defaultBaseUrl(),
        apiKeyCiphertext: this.crypto.encrypt(result.apiKey.key),
        signingSecretCiphertext: this.crypto.encrypt(
          result.apiKey.signingSecret,
        ),
        ...(webhookSecret
          ? { webhookSecretCiphertext: this.crypto.encrypt(webhookSecret) }
          : {}),
        isEnabled: true,
      },
    });

    return this.finishProvisioning(userId, store.id, {
      businessId: result.businessId,
      alreadyProvisioned: Boolean(result.alreadyProvisioned),
      adopted: Boolean(result.adopted),
      webhookRegistered: Boolean(webhookSecret),
      emailSynced: Boolean(ownerEmail),
    });
  }

  /** Rotates the store's API key and webhook secret at Rahyab. */
  async reconnectStore(userId: string) {
    await this.assertPartnerRate(userId);
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const config = this.partnerConfig();

    const rotated = await this.callPartner(() =>
      rotatePartnerKey(config, store.id),
    );
    const key = readRotatedKey(rotated);
    const hook = await this.callPartner(() =>
      rotatePartnerWebhookSecret(config, store.id),
    );

    await this.prisma.storeDeliverySetting.update({
      where: { id: setting.id },
      data: {
        apiKeyCiphertext: this.crypto.encrypt(key.key),
        signingSecretCiphertext: this.crypto.encrypt(key.signingSecret),
        ...(hook.secret
          ? { webhookSecretCiphertext: this.crypto.encrypt(hook.secret) }
          : {}),
        isEnabled: true,
      },
    });

    return this.finishProvisioning(userId, store.id, { rotated: true });
  }

  /**
   * Disconnects the store: revokes credentials at Rahyab when possible and
   * always clears them locally so no stale key keeps working from our side.
   */
  async disconnectStore(userId: string) {
    await this.assertPartnerRate(userId);
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);

    let remoteRevoked = false;
    try {
      const config = this.partnerConfig();
      await deprovisionBusiness(config, store.id);
      remoteRevoked = true;
    } catch (error) {
      // A missing partner endpoint (404/501) or unconfigured key must not block
      // the local cleanup; the store owner still expects "disconnected".
      const status = error instanceof RahyabPartnerError ? error.status : undefined;
      if (status !== 404 && status !== 501 && !(error instanceof ServiceUnavailableException)) {
        throw this.partnerHttpError(error);
      }
      this.logger.warn(
        `Rahyab deprovision skipped for store ${store.id}: ${(error as Error).message}`,
      );
    }

    const updated = await this.prisma.storeDeliverySetting.update({
      where: { id: setting.id },
      data: {
        apiKeyCiphertext: null,
        signingSecretCiphertext: null,
        webhookSecretCiphertext: null,
        isEnabled: false,
        lastVerifyOk: null,
        lastVerifyMessage: null,
      },
    });

    return {
      setting: this.presentSetting(updated),
      remoteRevoked,
    };
  }

  private async finishProvisioning(
    userId: string,
    storeId: string,
    partner: Record<string, unknown>,
  ) {
    const test = await this.testConnection(userId);
    const fresh = await this.ensureSetting(storeId);
    return {
      setting: this.presentSetting(fresh),
      partner,
      test,
    };
  }

  private async callPartner<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      throw this.partnerHttpError(error);
    }
  }

  private partnerHttpError(error: unknown): unknown {
    if (!(error instanceof RahyabPartnerError)) {
      return error;
    }
    this.logger.warn(`Rahyab partner call failed: ${error.message}`);

    if (error.status === 401 || error.status === 403) {
      return new ServiceUnavailableException(
        "کلید پارتنر رهیاب نامعتبر است؛ با مدیر سیستم تماس بگیرید",
      );
    }
    if (error.status === 404 || error.status === 501) {
      return new ServiceUnavailableException(
        "رهیاب هنوز سرویس «اتصال خودکار» را فعال نکرده است؛ فعلاً کلیدها را دستی وارد کنید",
      );
    }
    if (error.status === 409) {
      if (error.code === "PARTNER_REF_CONFLICT") {
        return new ConflictException(
          "این شماره موبایل از قبل یک کسب‌وکار در رهیاب دارد و اتصال خودکار نمی‌تواند کسب‌وکار دوم بسازد. آن کسب‌وکار را در پنل رهیاب حذف کنید یا کلید API را دستی در فرم «اتصال دستی» وارد کنید",
        );
      }
      return new ConflictException(
        "این فروشگاه قبلاً در رهیاب ثبت شده است؛ «اتصال مجدد» را بزنید",
      );
    }
    if (error.status === 400) {
      return new BadRequestException(error.message);
    }
    return new BadGatewayException(error.message);
  }

  /** Calls `GET /external/cities` with the stored credentials to validate them. */
  async testConnection(userId: string) {
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const credentials = this.credentialsFrom(setting, false);

    try {
      const cities = await this.request<RahyabCity[]>(
        credentials,
        "GET",
        "/external/cities",
      );
      await this.prisma.storeDeliverySetting.update({
        where: { id: setting.id },
        data: {
          lastVerifiedAt: new Date(),
          lastVerifyOk: true,
          lastVerifyMessage: null,
        },
      });
      return {
        ok: true,
        message: "اتصال به رهیاب برقرار شد.",
        cities: this.mapCities(cities),
      };
    } catch (error) {
      const message = this.errorMessage(error);
      await this.prisma.storeDeliverySetting.update({
        where: { id: setting.id },
        data: {
          lastVerifiedAt: new Date(),
          lastVerifyOk: false,
          lastVerifyMessage: message,
        },
      });
      return { ok: false, message, cities: [] };
    }
  }

  async listCities(userId: string) {
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const credentials = this.credentialsFrom(setting, false);
    const cities = await this.request<RahyabCity[]>(
      credentials,
      "GET",
      "/external/cities",
    );
    return this.mapCities(cities);
  }

  async quote(userId: string, dto: QuoteDeliveryDto) {
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const credentials = this.credentialsFrom(setting);
    const quote = await this.request<RahyabQuote>(
      credentials,
      "POST",
      "/external/pricing/quote",
      {
        cityId: dto.cityId,
        vehicleType: dto.vehicleType,
        pickupLat: dto.pickupLat,
        pickupLng: dto.pickupLng,
        dropoffLat: dto.dropoffLat,
        dropoffLng: dto.dropoffLng,
      },
    );
    return {
      price: quote.price ?? 0,
      currency: quote.currency ?? "IRT",
      distanceMeters: quote.distanceMeters ?? null,
      durationSeconds: quote.durationSeconds ?? null,
      city: quote.city?.name ?? null,
    };
  }

  // ---------------------------------------------------------------- shipments

  async createShipment(userId: string, orderId: string, dto: CreateShipmentDto) {
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const credentials = this.credentialsFrom(setting);

    const order = await this.prisma.order.findFirst({
      where: { id: orderId, storeId: store.id },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        customerName: true,
        customerPhone: true,
        rahyabOrderId: true,
        items: { select: { name: true, quantity: true } },
      },
    });
    if (!order) {
      throw new NotFoundException("سفارش یافت نشد");
    }
    if (order.rahyabOrderId) {
      throw new BadRequestException("برای این سفارش قبلاً ارسال رهیاب ثبت شده است");
    }
    if (order.status === OrderStatus.CANCELED) {
      throw new BadRequestException("سفارش لغوشده قابل ارسال نیست");
    }

    const cities = await this.request<RahyabCity[]>(
      credentials,
      "GET",
      "/external/cities",
    ).catch(() => []);
    const city = cities.find((item) => item.id === dto.cityId);

    const packageDescription =
      dto.packageDescription.trim() ||
      order.items.map((item) => `${item.name} × ${item.quantity}`).join("، ");

    // Rahyab requires canonical `09xxxxxxxxx` numbers; dropoff is mandatory
    // while pickup became optional (R6). Normalise every accepted local format
    // and reject only a value the owner explicitly typed but is unusable.
    if (
      dto.pickup.contactPhone?.trim() &&
      !normalizeIranMobile(dto.pickup.contactPhone)
    ) {
      throw new BadRequestException(
        "شماره تماس مبدأ معتبر نیست؛ آن را اصلاح کنید یا خالی بگذارید",
      );
    }
    const pickupPhone =
      normalizeIranMobile(dto.pickup.contactPhone) ??
      normalizeIranMobile(store.phone) ??
      undefined;
    const dropoffPhone =
      normalizeIranMobile(dto.dropoff.contactPhone) ??
      normalizeIranMobile(order.customerPhone);
    if (!dropoffPhone) {
      throw new BadRequestException(
        "شماره تماس مشتری معتبر نیست؛ شماره سفارش را اصلاح و دوباره تلاش کنید",
      );
    }

    // Rahyab requires a non-empty contact name on both sides (2..100 chars).
    const pickupName = (dto.pickup.contactName?.trim() || store.name || "").trim();
    if (pickupName.length < 2) {
      throw new BadRequestException(
        "نام تماس مبدأ الزامی است؛ آن را در فرم ارسال یا تنظیمات فروشگاه وارد کنید",
      );
    }
    const dropoffName = (
      dto.dropoff.contactName?.trim() ||
      order.customerName ||
      ""
    ).trim();
    if (dropoffName.length < 2) {
      throw new BadRequestException(
        "نام تماس مشتری الزامی است؛ نام مشتری در سفارش را اصلاح کنید",
      );
    }

    const paymentMethod = dto.paymentMethod ?? "CASH";
    let created: RahyabOrder;
    try {
      created = await this.request<RahyabOrder>(
        credentials,
        "POST",
        "/external/orders",
        {
          cityId: dto.cityId,
          vehicleType: dto.vehicleType,
          pickup: {
            address: dto.pickup.address.trim(),
            lat: dto.pickup.lat,
            lng: dto.pickup.lng,
            contactName: pickupName.slice(0, 100),
            contactPhone: pickupPhone,
            notes: dto.pickup.notes?.trim() || undefined,
          },
          dropoff: {
            address: dto.dropoff.address.trim(),
            lat: dto.dropoff.lat,
            lng: dto.dropoff.lng,
            contactName: dropoffName.slice(0, 100),
            contactPhone: dropoffPhone,
            notes: dto.dropoff.notes?.trim() || undefined,
          },
          packageDescription: packageDescription.slice(0, 500),
          packageWeightKg: dto.packageWeightKg,
          paymentMethod,
          externalOrderId: order.id,
          metadata: { orderNumber: order.orderNumber, source: "shomalicard" },
        },
        { idempotencyKey: `store-order-${order.id}` },
      );
    } catch (error) {
      throw this.mapShipmentError(error, paymentMethod);
    }

    return this.prisma.order.update({
      where: { id: order.id },
      data: {
        deliveryMode: "RAHYAB",
        rahyabOrderId: created.id,
        rahyabTrackingCode: created.trackingCode ?? null,
        rahyabCityId: dto.cityId,
        rahyabCityName: city?.name ?? null,
        deliveryStatus: created.status ?? "PENDING",
        deliveryFee: created.price ?? null,
        vehicleType: dto.vehicleType,
        packageWeightKg: dto.packageWeightKg ?? null,
        pickupAddress: dto.pickup.address.trim(),
        pickupLat: dto.pickup.lat,
        pickupLng: dto.pickup.lng,
        pickupContactName: pickupName.slice(0, 100),
        pickupContactPhone: pickupPhone,
        dropoffLat: dto.dropoff.lat,
        dropoffLng: dto.dropoff.lng,
        carrier: "رهیاب",
        trackingCode: created.trackingCode ?? null,
        deliveryLastSyncAt: new Date(),
        deliverySyncError: null,
      },
      select: { id: true, rahyabTrackingCode: true, deliveryStatus: true },
    });
  }

  async cancelShipment(userId: string, orderId: string, dto: CancelShipmentDto) {
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const credentials = this.credentialsFrom(setting);
    const order = await this.requireRahyabOrder(store.id, orderId);

    await this.request<RahyabOrder>(
      credentials,
      "POST",
      `/external/orders/${order.rahyabOrderId}/cancel`,
      { reason: dto.reason?.trim() || "لغو توسط فروشگاه" },
    );

    await this.applyCancel(store.id, order.rahyabOrderId!, "CANCELED");
    return this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, deliveryStatus: true },
    });
  }

  async syncOrder(userId: string, orderId: string) {
    const store = await this.store.requireStore(userId);
    const setting = await this.ensureSetting(store.id);
    const credentials = this.credentialsFrom(setting);
    const order = await this.requireRahyabOrder(store.id, orderId);
    return this.syncOne(credentials, store.id, order.id, order.rahyabOrderId!);
  }

  // ----------------------------------------------------------------- webhook

  async handleWebhook(
    token: string,
    rawBody: string,
    headers: { timestamp?: string; signature?: string; event?: string },
  ) {
    const setting = await this.prisma.storeDeliverySetting.findUnique({
      where: { webhookToken: token },
      select: { storeId: true, webhookSecretCiphertext: true, isEnabled: true },
    });
    if (!setting) {
      throw new NotFoundException("مقصد وبهوک یافت نشد");
    }
    if (!setting.webhookSecretCiphertext) {
      throw new UnauthorizedException("کلید وبهوک تنظیم نشده است");
    }

    const secret = this.crypto.decrypt(setting.webhookSecretCiphertext);
    const valid = verifyRahyabWebhook({
      timestamp: headers.timestamp,
      signature: headers.signature,
      rawBody,
      secret,
    });
    if (!valid) {
      throw new UnauthorizedException("امضای وبهوک نامعتبر است");
    }

    let body: RahyabWebhookBody;
    try {
      body = JSON.parse(rawBody) as RahyabWebhookBody;
    } catch {
      throw new BadRequestException("بدنه وبهوک نامعتبر است");
    }

    const event = body.event ?? headers.event ?? "unknown";
    const data = (body.data ?? {}) as RahyabOrder;
    const rahyabOrderId = data.id;
    if (!rahyabOrderId) {
      throw new BadRequestException("شناسه سفارش رهیاب در وبهوک نیست");
    }

    const eventKey = `${event}:${rahyabOrderId}:${data.status ?? ""}:${
      data.updatedAt ?? body.timestamp ?? ""
    }`;
    const already = await this.prisma.storeDeliveryEvent.findUnique({
      where: { eventKey },
      select: { id: true },
    });
    if (already) {
      return { received: true, duplicate: true };
    }
    try {
      await this.prisma.storeDeliveryEvent.create({
        data: {
          storeId: setting.storeId,
          eventKey,
          event,
          rahyabOrderId,
          payload: data as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      // Two deliveries of the same event can race the check above; the unique
      // `eventKey` makes one of them fail. Treat that as a duplicate so the
      // webhook contract ("always 2xx, at-most-once effect") still holds.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return { received: true, duplicate: true };
      }
      throw error;
    }

    const order = await this.prisma.order.findFirst({
      where: {
        storeId: setting.storeId,
        OR: [{ rahyabOrderId }, { id: data.externalOrderId ?? "__none__" }],
      },
      select: { id: true },
    });

    if (order) {
      await this.applyRahyabUpdate(setting.storeId, order.id, rahyabOrderId, data);
    } else {
      this.logger.warn(`Webhook for unknown order ${rahyabOrderId} (${event})`);
    }

    return { received: true };
  }

  // -------------------------------------------------------------- background

  /**
   * Polling fallback for stores whose webhook endpoint is missing or failing.
   * Runs periodically from the store module bootstrap hook.
   */
  async syncActiveShipments(): Promise<void> {
    if (this.syncing) {
      return;
    }
    this.syncing = true;
    try {
      const settings = await this.prisma.storeDeliverySetting.findMany({
        where: { isEnabled: true, apiKeyCiphertext: { not: null } },
        select: { storeId: true },
      });
      for (const { storeId } of settings) {
        const orders = await this.prisma.order.findMany({
          where: {
            storeId,
            rahyabOrderId: { not: null },
            status: { notIn: [OrderStatus.DELIVERED, OrderStatus.CANCELED] },
          },
          orderBy: { deliveryLastSyncAt: "asc" },
          take: 20,
          select: { id: true, rahyabOrderId: true, deliveryLastSyncAt: true },
        });
        if (!orders.length) {
          continue;
        }
        try {
          const setting = await this.ensureSetting(storeId);
          const credentials = this.credentialsFrom(setting);
          for (const order of orders) {
            if (
              order.deliveryLastSyncAt &&
              Date.now() - order.deliveryLastSyncAt.getTime() < 60_000
            ) {
              continue;
            }
            await this.syncOne(credentials, storeId, order.id, order.rahyabOrderId!);
          }
        } catch (error) {
          this.logger.warn(
            `Delivery sync skipped for store ${storeId}: ${(error as Error).message}`,
          );
        }
      }
    } finally {
      this.syncing = false;
    }
  }

  private async syncOne(
    credentials: RahyabCredentials,
    storeId: string,
    orderId: string,
    rahyabOrderId: string,
  ) {
    try {
      const remote = await this.request<RahyabOrder>(
        credentials,
        "GET",
        `/external/orders/${rahyabOrderId}`,
      );
      await this.applyRahyabUpdate(storeId, orderId, rahyabOrderId, remote);
      return this.prisma.order.findUnique({
        where: { id: orderId },
        select: { id: true, status: true, deliveryStatus: true },
      });
    } catch (error) {
      const message = this.errorMessage(error);
      await this.prisma.order.update({
        where: { id: orderId },
        data: { deliverySyncError: message, deliveryLastSyncAt: new Date() },
      });
      throw error;
    }
  }

  private async applyRahyabUpdate(
    storeId: string,
    orderId: string,
    rahyabOrderId: string,
    remote: RahyabOrder,
  ) {
    const status = remote.status ?? null;
    const courier = remote.courier ?? null;
    const trackingCode = remote.trackingCode ?? null;
    const cityName =
      typeof remote.city === "string"
        ? remote.city
        : (remote.city?.name ?? null);

    const baseData: Prisma.OrderUpdateInput = {
      rahyabOrderId,
      deliveryStatus: status,
      deliveryLastSyncAt: new Date(),
      deliverySyncError: null,
      ...(trackingCode
        ? { trackingCode, rahyabTrackingCode: trackingCode }
        : {}),
      ...(cityName ? { rahyabCityName: cityName } : {}),
      ...(remote.cityId ? { rahyabCityId: remote.cityId } : {}),
      ...(typeof remote.price === "number" ? { deliveryFee: remote.price } : {}),
      ...(courier?.fullName ? { courierName: courier.fullName } : {}),
      ...(courier?.phone ? { courierPhone: courier.phone } : {}),
    };

    if (status === "CANCELED" || status === "FAILED") {
      await this.applyCancel(storeId, rahyabOrderId, status);
      return;
    }

    if (status === "PICKED_UP" || status === "DELIVERED") {
      const now = new Date();
      await this.prisma.order.update({
        where: { id: orderId },
        data: {
          ...baseData,
          status:
            status === "DELIVERED" ? OrderStatus.DELIVERED : OrderStatus.SHIPPED,
          ...(status === "DELIVERED"
            ? { deliveredAt: now }
            : { shippedAt: now }),
        },
      });
      return;
    }

    await this.prisma.order.update({ where: { id: orderId }, data: baseData });
  }

  private async applyCancel(
    storeId: string,
    rahyabOrderId: string,
    deliveryStatus: string,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { storeId, rahyabOrderId },
      select: { id: true, status: true, items: true },
    });
    if (!order) {
      return;
    }
    const restoreStock = order.status !== OrderStatus.CANCELED;

    await this.prisma.$transaction(async (tx) => {
      if (restoreStock) {
        for (const item of order.items) {
          if (!item.productId) {
            continue;
          }
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
          await tx.inventoryMovement.create({
            data: {
              productId: item.productId,
              delta: item.quantity,
              reason: "لغو ارسال رهیاب",
            },
          });
        }
      }
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.CANCELED,
          deliveryStatus,
          deliveryLastSyncAt: new Date(),
          deliverySyncError: null,
        },
      });
    });
  }

  // ----------------------------------------------------------------- helpers

  private async ensureSetting(storeId: string) {
    const existing = await this.prisma.storeDeliverySetting.findUnique({
      where: { storeId },
    });
    if (existing) {
      return existing;
    }
    return this.prisma.storeDeliverySetting.create({
      data: {
        storeId,
        baseUrl: this.defaultBaseUrl(),
        webhookToken: this.crypto.randomToken(24),
      },
    });
  }

  private credentialsFrom(setting: {
    baseUrl: string;
    apiKeyCiphertext: string | null;
    signingSecretCiphertext: string | null;
    isEnabled: boolean;
  }, requireEnabled = true): RahyabCredentials {
    if (requireEnabled && !setting.isEnabled) {
      throw new ForbiddenException(
        "ارسال با رهیاب برای این فروشگاه فعال نیست؛ ابتدا در تنظیمات ارسال فعال کنید",
      );
    }
    if (!setting.apiKeyCiphertext || !setting.signingSecretCiphertext) {
      throw new BadRequestException(
        "کلید API و کلید امضای رهیاب تنظیم نشده است",
      );
    }
    return {
      baseUrl: setting.baseUrl,
      apiKey: this.crypto.decrypt(setting.apiKeyCiphertext),
      signingSecret: this.crypto.decrypt(setting.signingSecretCiphertext),
    };
  }

  private async requireRahyabOrder(storeId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, storeId },
      select: { id: true, rahyabOrderId: true },
    });
    if (!order) {
      throw new NotFoundException("سفارش یافت نشد");
    }
    if (!order.rahyabOrderId) {
      throw new BadRequestException("برای این سفارش ارسال رهیاب ثبت نشده است");
    }
    return order;
  }

  private presentSetting(setting: {
    id: string;
    baseUrl: string;
    webhookToken: string;
    isEnabled: boolean;
    apiKeyCiphertext: string | null;
    signingSecretCiphertext: string | null;
    webhookSecretCiphertext: string | null;
    lastVerifiedAt: Date | null;
    lastVerifyOk: boolean | null;
    lastVerifyMessage: string | null;
  }) {
    const mask = (value: string | null) => {
      if (!value) {
        return null;
      }
      try {
        return this.crypto.mask(this.crypto.decrypt(value));
      } catch {
        return "••••";
      }
    };
    return {
      id: setting.id,
      baseUrl: setting.baseUrl,
      isEnabled: setting.isEnabled,
      hasApiKey: Boolean(setting.apiKeyCiphertext),
      hasSigningSecret: Boolean(setting.signingSecretCiphertext),
      hasWebhookSecret: Boolean(setting.webhookSecretCiphertext),
      apiKeyHint: mask(setting.apiKeyCiphertext),
      signingSecretHint: mask(setting.signingSecretCiphertext),
      webhookSecretHint: mask(setting.webhookSecretCiphertext),
      webhookUrl: this.webhookUrl(setting.webhookToken),
      lastVerifiedAt: setting.lastVerifiedAt,
      lastVerifyOk: setting.lastVerifyOk,
      lastVerifyMessage: setting.lastVerifyMessage,
    };
  }

  private mapCities(cities: RahyabCity[] | null) {
    return (cities ?? []).map((city) => ({
      id: city.id,
      name: city.name,
      slug: city.slug ?? null,
      province: city.province ?? null,
      centerLat: city.centerLat ?? null,
      centerLng: city.centerLng ?? null,
    }));
  }

  private errorMessage(error: unknown): string {
    if (error instanceof RahyabRequestError) {
      return error.message;
    }
    return (error as Error).message;
  }

  /**
   * Calls Rahyab and normalises provider failures into HTTP errors so callers
   * never surface a bare 500 for an upstream rejection.
   */
  private async request<T>(
    credentials: RahyabCredentials,
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    options?: { idempotencyKey?: string },
  ): Promise<T> {
    try {
      return await rahyabRequest<T>(credentials, method, path, body, options);
    } catch (error) {
      this.logger.warn(`Rahyab ${method} ${path} failed: ${this.errorMessage(error)}`);
      const wrapped = new BadGatewayException(this.errorMessage(error));
      if (error instanceof Error) {
        Object.assign(wrapped, { cause: error });
      }
      throw wrapped;
    }
  }

  /** Recovers the original `RahyabRequestError` even after `request()` wraps it. */
  private rahyabErrorOf(error: unknown): RahyabRequestError | undefined {
    if (error instanceof RahyabRequestError) {
      return error;
    }
    const cause = (error as { cause?: unknown } | null)?.cause;
    return cause instanceof RahyabRequestError ? cause : undefined;
  }

  /**
   * Turns Rahyab's free-text rejections into actionable Persian errors for the
   * store owner (wallet balance, coverage zone, rate limit, bad input).
   * Rahyab's machine-readable `code` wins when present (R9); the message
   * patterns remain as a fallback for older responses.
   */
  private mapShipmentError(error: unknown, paymentMethod: string) {
    const message = this.errorMessage(error);
    const code = this.rahyabErrorOf(error)?.code;

    if (code === "INSUFFICIENT_WALLET" || /کیف پول|اعتبار کسب|موجودی/.test(message)) {
      return new BadRequestException(
        paymentMethod === "BUSINESS_CREDIT"
          ? "اعتبار کیف پول کسب‌وکار در رهیاب کافی نیست؛ کیف پول رهیاب را شارژ کنید یا روش پرداخت «نقدی»/«آنلاین» را انتخاب کنید"
          : `رهیاب درخواست را به دلیل موجودی/اعتبار رد کرد: ${message}`,
      );
    }
    if (code === "DROPOFF_PHONE_REQUIRED") {
      return new BadRequestException(
        "شماره تماس مشتری الزامی است؛ شماره سفارش را اصلاح و دوباره تلاش کنید",
      );
    }
    if (/محدوده|خارج از/.test(message)) {
      return new BadRequestException(
        "مبدأ یا مقصد خارج از محدودهٔ سرویس‌دهی رهیاب است؛ شهر و موقعیت روی نقشه را بررسی کنید",
      );
    }
    if (/محدودیت نرخ|نرخ/.test(message)) {
      return new HttpException(
        "سقف درخواست‌های رهیاب پر شده است؛ چند لحظه بعد دوباره تلاش کنید",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (error instanceof BadGatewayException) {
      return error;
    }
    return new BadGatewayException(message);
  }

  // ------------------------------------------------------------------- admin

  async adminListDeliveries(search?: string) {
    const term = search?.trim();
    const stores = await this.prisma.store.findMany({
      where: term
        ? {
            OR: [
              { name: { contains: term, mode: "insensitive" } },
              { slug: { contains: term, mode: "insensitive" } },
              { owner: { phone: { contains: term } } },
            ],
          }
        : {},
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        slug: true,
        owner: { select: { id: true, fullName: true, phone: true } },
        deliverySetting: {
          select: {
            isEnabled: true,
            lastVerifiedAt: true,
            lastVerifyOk: true,
            lastVerifyMessage: true,
            apiKeyCiphertext: true,
            signingSecretCiphertext: true,
            webhookSecretCiphertext: true,
          },
        },
        _count: { select: { orders: true } },
      },
    });

    const rahyabOrders = await this.prisma.order.groupBy({
      by: ["storeId"],
      where: { deliveryMode: "RAHYAB" },
      _count: { _all: true },
    });
    const rahyabByStore = new Map(
      rahyabOrders.map((row) => [row.storeId, row._count._all]),
    );

    return stores.map(({ _count, deliverySetting, ...store }) => ({
      storeId: store.id,
      storeName: store.name,
      storeSlug: store.slug,
      owner: store.owner,
      orders: _count.orders,
      rahyabOrders: rahyabByStore.get(store.id) ?? 0,
      hasCredentials: Boolean(
        deliverySetting?.apiKeyCiphertext &&
          deliverySetting?.signingSecretCiphertext,
      ),
      hasWebhookSecret: Boolean(deliverySetting?.webhookSecretCiphertext),
      isEnabled: deliverySetting?.isEnabled ?? false,
      lastVerifiedAt: deliverySetting?.lastVerifiedAt ?? null,
      lastVerifyOk: deliverySetting?.lastVerifyOk ?? null,
      lastVerifyMessage: deliverySetting?.lastVerifyMessage ?? null,
    }));
  }

  async adminSetEnabled(storeId: string, isEnabled: boolean) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true },
    });
    if (!store) {
      throw new NotFoundException("فروشگاه یافت نشد");
    }
    const setting = await this.ensureSetting(store.id);
    const updated = await this.prisma.storeDeliverySetting.update({
      where: { id: setting.id },
      data: { isEnabled },
      select: { storeId: true, isEnabled: true },
    });
    return updated;
  }
}
