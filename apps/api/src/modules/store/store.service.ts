import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../common/prisma/prisma.service";
import { slugify } from "../../common/utils/slug.util";
import {
  OrderStatus,
  PaymentStatus,
  Prisma,
  StoreSubscriptionStatus,
} from "../../generated/prisma/client";
import { PaypingService } from "../payments/payping.service";
import { WalletService } from "../wallet/wallet.service";
import { BusinessAccessService } from "../business-access/business-access.service";
import { AdjustStockDto } from "./dto/adjust-stock.dto";
import { CreateStorePackageDto } from "./dto/create-store-package.dto";
import { CreateOrderDto } from "./dto/create-order.dto";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateOrderStatusDto } from "./dto/update-order-status.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { UpdateStorePackageDto } from "./dto/update-store-package.dto";
import { UpdateStoreDto } from "./dto/update-store.dto";
import {
  computeHourlyRate,
  computePlans,
  describeRestrictions,
  normalizeRestrictions,
  planByCode,
  type PlanCode,
} from "./store-plans";
import { calculateSubscriptionExpiry } from "./store-subscription.helpers";

const productSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  price: true,
  compareAtPrice: true,
  sku: true,
  stock: true,
  images: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

const orderSelect = {
  id: true,
  orderNumber: true,
  customerName: true,
  customerPhone: true,
  customerAddress: true,
  note: true,
  status: true,
  total: true,
  carrier: true,
  trackingCode: true,
  shippedAt: true,
  deliveredAt: true,
  deliveryMode: true,
  deliveryFee: true,
  deliveryStatus: true,
  deliverySyncError: true,
  deliveryLastSyncAt: true,
  rahyabOrderId: true,
  rahyabTrackingCode: true,
  rahyabCityId: true,
  rahyabCityName: true,
  vehicleType: true,
  packageWeightKg: true,
  pickupAddress: true,
  pickupLat: true,
  pickupLng: true,
  pickupContactName: true,
  pickupContactPhone: true,
  dropoffLat: true,
  dropoffLng: true,
  courierName: true,
  courierPhone: true,
  createdAt: true,
  updatedAt: true,
  items: {
    select: {
      id: true,
      productId: true,
      name: true,
      price: true,
      quantity: true,
    },
  },
} as const;

const storeSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  logoUrl: true,
  phone: true,
  address: true,
  isActive: true,
  createdAt: true,
} as const;

const subscriptionSelect = {
  id: true,
  status: true,
  planCode: true,
  hourlyRate: true,
  lastChargedAt: true,
  startedAt: true,
  expiresAt: true,
  package: {
    select: {
      id: true,
      slug: true,
      name: true,
      price: true,
      durationDays: true,
      isDefault: true,
    },
  },
} as const;

@Injectable()
export class StoreService {
  private readonly logger = new Logger(StoreService.name);
  private readonly webBaseUrl: string;
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payping: PaypingService,
    private readonly wallet: WalletService,
    private readonly access: BusinessAccessService,
    config: ConfigService,
  ) {
    this.webBaseUrl = (
      config.get<string>("payping.webBaseUrl") ?? "https://shomalicard.ir"
    ).replace(/\/+$/, "");
    this.publicBaseUrl = (
      config.get<string>("payping.publicBaseUrl") ?? this.webBaseUrl
    ).replace(/\/+$/, "");
  }

  async listPackages() {
    const packages = await this.prisma.storePackage.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        price: true,
        durationDays: true,
        discount3Months: true,
        discount6Months: true,
        discount12Months: true,
        payPerUseEnabled: true,
        payPerUseMarkupPercent: true,
        features: true,
        isDefault: true,
      },
    });
    return packages.map((pack) => ({
      ...pack,
      plans: computePlans(pack),
      payPerUse: {
        enabled: pack.payPerUseEnabled,
        markupPercent: pack.payPerUseMarkupPercent,
        hourlyRate: computeHourlyRate(
          pack.price,
          pack.payPerUseMarkupPercent,
        ),
      },
    }));
  }

  async getStoreAccess(userId: string) {
    const subscription = await this.prisma.storeSubscription.findFirst({
      where: {
        business: { ownerId: userId, deletedAt: null },
        status: StoreSubscriptionStatus.ACTIVE,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { id: true },
    });
    return { hasAccess: Boolean(subscription) };
  }

  async getBusinessSubscription(userId: string, businessId: string) {
    const business = await this.assertBusinessOwner(userId, businessId);
    await this.assignDefaultSubscription(businessId, business.ownerId);
    const [subscription, packages] = await Promise.all([
      this.findActiveSubscription(businessId),
      this.listPackages(),
    ]);
    return { subscription, packages };
  }

  async getBusinessSubscriptionSummary(businessId: string) {
    const subscription = await this.prisma.storeSubscription.findFirst({
      where: this.activeSubscriptionWhere(businessId),
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        planCode: true,
        hourlyRate: true,
        lastChargedAt: true,
        startedAt: true,
        expiresAt: true,
        package: {
          select: {
            id: true,
            slug: true,
            name: true,
            price: true,
            durationDays: true,
            isDefault: true,
            displayRestrictions: true,
            features: true,
            payPerUseEnabled: true,
            payPerUseMarkupPercent: true,
            postingEnabled: true,
          },
        },
      },
    });
    if (!subscription) {
      return null;
    }
    const now = new Date();
    const restrictions = normalizeRestrictions(
      subscription.package.displayRestrictions,
    );
    const remaining =
      subscription.expiresAt === null
        ? null
        : Math.max(
            0,
            Math.ceil(
              (subscription.expiresAt.getTime() - now.getTime()) /
                (24 * 60 * 60 * 1000),
            ),
          );
    const features = Array.isArray(subscription.package.features)
      ? subscription.package.features.filter(
          (item): item is string => typeof item === "string",
        )
      : [];
    return {
      ...subscription,
      package: {
        ...subscription.package,
        features,
      },
      limitations: describeRestrictions(restrictions),
      remainingDays: remaining,
      isFree:
        subscription.package.isDefault ||
        subscription.planCode === "default" ||
        subscription.package.price === 0,
      isHourly: subscription.planCode === "hourly",
      needsRenewal: remaining !== null && remaining <= 5,
    };
  }

  private findActiveSubscription(businessId: string) {
    return this.prisma.storeSubscription.findFirst({
      where: this.activeSubscriptionWhere(businessId),
      orderBy: { createdAt: "desc" },
      select: subscriptionSelect,
    });
  }

  private activeSubscriptionWhere(
    businessId: string,
  ): Prisma.StoreSubscriptionWhereInput {
    return {
      businessId,
      status: StoreSubscriptionStatus.ACTIVE,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    };
  }

  async purchase(
    userId: string,
    businessId: string,
    slug: string,
    planCode: PlanCode = "monthly",
  ) {
    await this.assertBusinessOwner(userId, businessId);
    const pack = await this.prisma.storePackage.findFirst({
      where: { slug, isActive: true },
    });
    if (!pack) {
      throw new NotFoundException("بسته موردنظر یافت نشد");
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, phone: true, email: true, fullName: true },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }

    if (planCode === "hourly") {
      return this.startPayPerUse(userId, businessId, pack);
    }

    const plan = planByCode(pack, planCode);
    if (!plan) {
      throw new BadRequestException("نوع اشتراک نامعتبر است");
    }

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        businessId,
        kind: "STORE",
        packageId: pack.id,
        packageName: pack.name,
        packageSlug: pack.slug,
        durationDays: plan.durationDays,
        planCode: plan.code,
        amount: plan.amount,
        status: PaymentStatus.PENDING,
        gateway: plan.amount > 0 ? "PAYPING" : "FREE",
        reference: this.generateCode("STR"),
        invoiceNumber: this.generateInvoiceNumber(),
      },
      select: {
        id: true,
        kind: true,
        packageId: true,
        packageName: true,
        packageSlug: true,
        durationDays: true,
        planCode: true,
        amount: true,
        status: true,
        gateway: true,
        reference: true,
        invoiceNumber: true,
        paidAt: true,
        createdAt: true,
      },
    });

    if (plan.amount <= 0) {
      await this.fulfillStorePayment(payment.id);
      const subscription = await this.findActiveSubscription(businessId);
      return {
        mode: "free" as const,
        paymentUrl: null,
        payment,
        subscription,
      };
    }

    const created = await this.payping.createPayment({
      amount: payment.amount,
      returnUrl: `${this.publicBaseUrl}/api/payments/payping/store`,
      clientRefId: payment.reference,
      payerIdentity: user.phone ?? user.email ?? user.id,
      payerName: user.fullName,
      description: `خرید ${pack.name} (${plan.label})`,
    });
    if (!created.ok || !created.paymentUrl) {
      await this.markPaymentFailed(payment.reference);
      throw new BadRequestException(created.message);
    }
    return {
      mode: "gateway" as const,
      paymentUrl: created.paymentUrl,
      payment,
    };
  }

  /**
   * Activates a pay-per-use subscription and charges the first hour from the
   * wallet. Subsequent hours are charged lazily when the business is viewed.
   */
  private async startPayPerUse(
    userId: string,
    businessId: string,
    pack: {
      id: string;
      slug: string;
      name: string;
      price: number;
      payPerUseEnabled: boolean;
      payPerUseMarkupPercent: number;
    },
  ) {
    if (!pack.payPerUseEnabled) {
      throw new BadRequestException("اشتراک ساعتی برای این بسته فعال نیست");
    }
    const hourlyRate = computeHourlyRate(
      pack.price,
      pack.payPerUseMarkupPercent,
    );
    if (hourlyRate <= 0) {
      throw new BadRequestException("نرخ ساعتی این بسته تعیین نشده است");
    }

    const settings = await this.wallet.getSettings();
    if (!settings.isEnabled) {
      throw new ForbiddenException("کیف پول در حال حاضر غیرفعال است");
    }
    const wallet = await this.wallet.getOrCreateWallet(userId);
    if (!wallet.isActive) {
      throw new ForbiddenException("کیف پول شما غیرفعال است");
    }

    const now = new Date();
    const existing = await this.prisma.storeSubscription.findFirst({
      where: this.activeSubscriptionWhere(businessId),
      orderBy: { createdAt: "desc" },
    });

    const subscription = existing
      ? await this.prisma.storeSubscription.update({
          where: { id: existing.id },
          data: {
            packageId: pack.id,
            planCode: "hourly",
            hourlyRate,
            lastChargedAt: now,
            startedAt: now,
            expiresAt: null,
            status: StoreSubscriptionStatus.ACTIVE,
          },
        })
      : await this.prisma.storeSubscription.create({
          data: {
            userId,
            businessId,
            packageId: pack.id,
            planCode: "hourly",
            hourlyRate,
            lastChargedAt: now,
            status: StoreSubscriptionStatus.ACTIVE,
            startedAt: now,
            expiresAt: null,
          },
        });

    const charge = await this.wallet.tryChargeUsage(
      userId,
      hourlyRate,
      `USG-${subscription.id}-${Math.floor(now.getTime() / 3_600_000)}`,
      `مصرف ساعتی ${pack.name}`,
    );
    if (!charge) {
      await this.prisma.storeSubscription.update({
        where: { id: subscription.id },
        data: { status: StoreSubscriptionStatus.EXPIRED },
      });
      await this.assignDefaultSubscription(businessId, userId).catch(
        () => undefined,
      );
      throw new BadRequestException(
        "موجودی کیف پول برای شروع اشتراک ساعتی کافی نیست",
      );
    }

    await this.ensureStore(userId);
    const current = await this.findActiveSubscription(businessId);
    return {
      mode: "pay-per-use" as const,
      paymentUrl: null,
      subscription: current,
      hourlyRate,
    };
  }

  async handlePaymentCallback(
    payload: Record<string, unknown>,
  ): Promise<{ redirectUrl: string }> {
    const callback = this.payping.parseCallback(payload);
    if (callback.status !== 1 || !callback.reference) {
      const failedPayment = callback.reference
        ? await this.prisma.payment.findUnique({
            where: { reference: callback.reference },
            select: { kind: true, businessId: true },
          })
        : null;
      if (callback.reference) {
        await this.markPaymentFailed(callback.reference);
      }
      return {
        redirectUrl: this.businessSubscriptionUrl(
          failedPayment?.kind === "STORE" ? failedPayment.businessId : null,
          "failed",
        ),
      };
    }

    const payment = await this.prisma.payment.findUnique({
      where: { reference: callback.reference },
    });
    if (!payment || payment.kind !== "STORE") {
      return {
        redirectUrl: this.businessSubscriptionUrl(null, "failed"),
      };
    }
    const successUrl = this.businessSubscriptionUrl(
      payment.businessId,
      "success",
    );
    const failureUrl = this.businessSubscriptionUrl(
      payment.businessId,
      "failed",
    );
    if (payment.status === PaymentStatus.PAID) {
      return { redirectUrl: successUrl };
    }
    if (callback.amount !== null && callback.amount !== payment.amount) {
      this.logger.warn(
        `Payping amount mismatch for ${payment.reference}: expected ${payment.amount}, got ${callback.amount}`,
      );
      return { redirectUrl: failureUrl };
    }
    if (!callback.paymentCode || !callback.paymentRefId) {
      return { redirectUrl: failureUrl };
    }

    const verified = await this.payping.verifyPayment({
      paymentRefId: callback.paymentRefId,
      paymentCode: callback.paymentCode,
      amount: payment.amount,
    });
    if (!verified.ok) {
      return { redirectUrl: failureUrl };
    }

    await this.fulfillStorePayment(payment.id);
    return { redirectUrl: successUrl };
  }

  private businessSubscriptionUrl(
    businessId: string | null | undefined,
    status: "success" | "failed",
  ): string {
    if (businessId) {
      return `${this.webBaseUrl}/business/${businessId}/subscription?payment=${status}`;
    }
    return `${this.webBaseUrl}/business?payment=${status}`;
  }

  private async fulfillStorePayment(paymentId: string): Promise<void> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
    });
    if (!payment) {
      throw new NotFoundException("تراکنش یافت نشد");
    }
    if (payment.status === PaymentStatus.PAID) {
      return;
    }
    if (!payment.businessId) {
      throw new BadRequestException("کسب‌وکار مرتبط با پرداخت یافت نشد");
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.PAID, paidAt: now },
      });
      if (claimed.count === 0) {
        return;
      }
      const targetPackage = await tx.storePackage.findUnique({
        where: { id: payment.packageId },
        select: { isDefault: true },
      });
      const isDefaultPackage = targetPackage?.isDefault === true;
      const existing = await tx.storeSubscription.findFirst({
        where: {
          businessId: payment.businessId!,
          status: StoreSubscriptionStatus.ACTIVE,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: { createdAt: "desc" },
      });
      if (existing) {
        const isRenewal =
          existing.packageId === payment.packageId && !isDefaultPackage;
        const expiresAt = isDefaultPackage
          ? null
          : calculateSubscriptionExpiry(
              existing,
              payment.packageId,
              payment.durationDays,
              now,
            );
        await tx.storeSubscription.update({
          where: { id: existing.id },
          data: {
            packageId: payment.packageId,
            planCode: isDefaultPackage ? "default" : payment.planCode,
            status: StoreSubscriptionStatus.ACTIVE,
            startedAt: isRenewal ? existing.startedAt : now,
            expiresAt,
          },
        });
        await tx.storeSubscription.updateMany({
          where: {
            businessId: payment.businessId!,
            id: { not: existing.id },
            status: StoreSubscriptionStatus.ACTIVE,
          },
          data: { status: StoreSubscriptionStatus.EXPIRED },
        });
      } else {
        await tx.storeSubscription.create({
          data: {
            userId: payment.userId,
            businessId: payment.businessId!,
            packageId: payment.packageId,
            planCode: isDefaultPackage ? "default" : payment.planCode,
            status: StoreSubscriptionStatus.ACTIVE,
            startedAt: now,
            expiresAt: isDefaultPackage
              ? null
              : calculateSubscriptionExpiry(
                  null,
                  payment.packageId,
                  payment.durationDays,
                  now,
                ),
          },
        });
      }
    });
    await this.ensureStore(payment.userId);
  }

  private async markPaymentFailed(reference: string): Promise<void> {
    await this.prisma.payment.updateMany({
      where: { reference, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.FAILED },
    });
  }

  private generateCode(prefix: string): string {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
  }

  private generateInvoiceNumber(): string {
    const year = new Intl.DateTimeFormat("en-US-u-ca-persian", {
      year: "numeric",
    })
      .formatToParts(new Date())
      .find((part) => part.type === "year")?.value;
    const serial = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
      .toUpperCase()
      .slice(-8);
    return `INV-${year ?? "1400"}-${serial}`;
  }

  async getStore(userId: string) {
    await this.assertActive(userId);
    const store = await this.prisma.store.findUnique({
      where: { ownerId: userId },
      select: storeSelect,
    });
    if (!store) {
      throw new NotFoundException("فروشگاه یافت نشد");
    }
    return store;
  }

  async updateStore(userId: string, dto: UpdateStoreDto) {
    const store = await this.requireStore(userId);
    return this.prisma.store.update({
      where: { id: store.id },
      data: {
        name: dto.name?.trim(),
        description:
          dto.description === undefined ? undefined : dto.description.trim() || null,
        logoUrl: dto.logoUrl === undefined ? undefined : dto.logoUrl || null,
        phone: dto.phone === undefined ? undefined : dto.phone.trim() || null,
        address:
          dto.address === undefined ? undefined : dto.address.trim() || null,
      },
      select: storeSelect,
    });
  }

  async overview(userId: string) {
    const store = await this.requireStore(userId);
    const [products, activeProducts, lowStock, orders, pending, shipped, revenue] =
      await this.prisma.$transaction([
        this.prisma.product.count({ where: { storeId: store.id } }),
        this.prisma.product.count({
          where: { storeId: store.id, isActive: true },
        }),
        this.prisma.product.count({
          where: { storeId: store.id, stock: { lte: 5 } },
        }),
        this.prisma.order.count({ where: { storeId: store.id } }),
        this.prisma.order.count({
          where: { storeId: store.id, status: OrderStatus.PENDING },
        }),
        this.prisma.order.count({
          where: { storeId: store.id, status: OrderStatus.SHIPPED },
        }),
        this.prisma.order.aggregate({
          where: {
            storeId: store.id,
            status: {
              in: [OrderStatus.PAID, OrderStatus.SHIPPED, OrderStatus.DELIVERED],
            },
          },
          _sum: { total: true },
        }),
      ]);

    const recentOrders = await this.prisma.order.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: orderSelect,
    });

    return {
      products,
      activeProducts,
      lowStock,
      orders,
      pending,
      shipped,
      revenue: revenue._sum.total ?? 0,
      recentOrders,
    };
  }

  async listProducts(userId: string) {
    const store = await this.requireStore(userId);
    return this.prisma.product.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: "desc" },
      select: productSelect,
    });
  }

  async getProduct(userId: string, id: string) {
    const store = await this.requireStore(userId);
    const product = await this.prisma.product.findFirst({
      where: { id, storeId: store.id },
      select: productSelect,
    });
    if (!product) {
      throw new NotFoundException("محصول یافت نشد");
    }
    return product;
  }

  async createProduct(userId: string, dto: CreateProductDto) {
    const store = await this.requireStore(userId);
    const stock = dto.stock ?? 0;
    const product = await this.prisma.product.create({
      data: {
        storeId: store.id,
        name: dto.name.trim(),
        slug: slugify(dto.name),
        description: dto.description?.trim() || null,
        price: dto.price,
        compareAtPrice: dto.compareAtPrice ?? null,
        sku: dto.sku?.trim() || null,
        stock,
        images: dto.images?.length ? dto.images : Prisma.JsonNull,
        isActive: dto.isActive ?? true,
      },
      select: productSelect,
    });
    if (stock > 0) {
      await this.prisma.inventoryMovement.create({
        data: {
          productId: product.id,
          delta: stock,
          reason: "موجودی اولیه",
        },
      });
    }
    return product;
  }

  async updateProduct(userId: string, id: string, dto: UpdateProductDto) {
    const store = await this.requireStore(userId);
    const product = await this.prisma.product.findFirst({
      where: { id, storeId: store.id },
      select: { id: true, stock: true },
    });
    if (!product) {
      throw new NotFoundException("محصول یافت نشد");
    }

    let stockMovement: number | null = null;
    if (dto.stock !== undefined && dto.stock !== product.stock) {
      stockMovement = dto.stock - product.stock;
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        description:
          dto.description === undefined ? undefined : dto.description.trim() || null,
        price: dto.price,
        compareAtPrice:
          dto.compareAtPrice === undefined ? undefined : dto.compareAtPrice,
        sku: dto.sku === undefined ? undefined : dto.sku.trim() || null,
        stock: dto.stock,
        images:
          dto.images === undefined
            ? undefined
            : dto.images.length
              ? dto.images
              : Prisma.JsonNull,
        isActive: dto.isActive,
      },
      select: productSelect,
    });
    if (stockMovement !== null) {
      await this.prisma.inventoryMovement.create({
        data: {
          productId: id,
          delta: stockMovement,
          reason: "ویرایش موجودی",
        },
      });
    }
    return updated;
  }

  async removeProduct(userId: string, id: string) {
    const store = await this.requireStore(userId);
    const product = await this.prisma.product.findFirst({
      where: { id, storeId: store.id },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException("محصول یافت نشد");
    }
    await this.prisma.product.delete({ where: { id } });
    return { id };
  }

  async adjustStock(userId: string, id: string, dto: AdjustStockDto) {
    const store = await this.requireStore(userId);
    const product = await this.prisma.product.findFirst({
      where: { id, storeId: store.id },
      select: { id: true, stock: true },
    });
    if (!product) {
      throw new NotFoundException("محصول یافت نشد");
    }
    const next = product.stock + dto.delta;
    if (next < 0) {
      throw new BadRequestException("موجودی نمی‌تواند منفی شود");
    }
    const [updated] = await this.prisma.$transaction([
      this.prisma.product.update({
        where: { id },
        data: { stock: next },
        select: productSelect,
      }),
      this.prisma.inventoryMovement.create({
        data: {
          productId: id,
          delta: dto.delta,
          reason: dto.reason?.trim() || "تنظیم دستی موجودی",
        },
      }),
    ]);
    return updated;
  }

  async listOrders(userId: string, status?: OrderStatus) {
    const store = await this.requireStore(userId);
    return this.prisma.order.findMany({
      where: { storeId: store.id, ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" },
      select: orderSelect,
    });
  }

  async getOrder(userId: string, id: string) {
    const store = await this.requireStore(userId);
    const order = await this.prisma.order.findFirst({
      where: { id, storeId: store.id },
      select: orderSelect,
    });
    if (!order) {
      throw new NotFoundException("سفارش یافت نشد");
    }
    return order;
  }

  async createOrder(userId: string, dto: CreateOrderDto) {
    const store = await this.requireStore(userId);
    const ids = dto.items.map((item) => item.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: ids }, storeId: store.id },
      select: { id: true, name: true, price: true, stock: true },
    });
    const productMap = new Map(products.map((product) => [product.id, product]));

    let total = 0;
    for (const item of dto.items) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new BadRequestException("یکی از محصولات انتخاب‌شده معتبر نیست");
      }
      if (product.stock < item.quantity) {
        throw new BadRequestException(
          `موجودی محصول «${product.name}» کافی نیست`,
        );
      }
      total += product.price * item.quantity;
    }

    const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          storeId: store.id,
          orderNumber,
          customerName: dto.customerName.trim(),
          customerPhone: dto.customerPhone.trim(),
          customerAddress: dto.customerAddress?.trim() || null,
          note: dto.note?.trim() || null,
          deliveryMode: dto.deliveryMode ?? "SELF",
          total,
          items: {
            create: dto.items.map((item) => {
              const product = productMap.get(item.productId)!;
              return {
                productId: product.id,
                name: product.name,
                price: product.price,
                quantity: item.quantity,
              };
            }),
          },
        },
        select: orderSelect,
      });

      for (const item of dto.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
        await tx.inventoryMovement.create({
          data: {
            productId: item.productId,
            delta: -item.quantity,
            reason: `سفارش ${orderNumber}`,
          },
        });
      }

      return order;
    });
  }

  async updateOrderStatus(
    userId: string,
    id: string,
    dto: UpdateOrderStatusDto,
  ) {
    const store = await this.requireStore(userId);
    const order = await this.prisma.order.findFirst({
      where: { id, storeId: store.id },
      select: { id: true, status: true, items: true, rahyabOrderId: true },
    });
    if (!order) {
      throw new NotFoundException("سفارش یافت نشد");
    }

    if (
      dto.status === "CANCELED" &&
      order.rahyabOrderId &&
      order.status !== OrderStatus.CANCELED
    ) {
      throw new BadRequestException(
        "این سفارش از طریق رهیاب ارسال شده است؛ آن را از بخش «ارسال با رهیاب» لغو کنید",
      );
    }

    const now = new Date();
    const restoreStock =
      dto.status === "CANCELED" && order.status !== OrderStatus.CANCELED;

    return this.prisma.$transaction(async (tx) => {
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
              reason: "لغو سفارش",
            },
          });
        }
      }

      return tx.order.update({
        where: { id },
        data: {
          status: dto.status as OrderStatus,
          carrier:
            dto.carrier === undefined ? undefined : dto.carrier.trim() || null,
          trackingCode:
            dto.trackingCode === undefined
              ? undefined
              : dto.trackingCode.trim() || null,
          shippedAt:
            dto.status === "SHIPPED" ? now : undefined,
          deliveredAt:
            dto.status === "DELIVERED" ? now : undefined,
        },
        select: orderSelect,
      });
    });
  }

  async adminListPackages() {
    const packages = await this.prisma.storePackage.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { _count: { select: { subscriptions: true } } },
    });
    return packages.map(({ _count, ...pack }) => ({
      ...pack,
      subscriptionCount: _count.subscriptions,
    }));
  }

  async applyDefaultPackage(packageId: string) {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.storePackage.updateMany({
        where: { id: { not: packageId }, isDefault: true },
        data: { isDefault: false },
      });
      await tx.storePackage.update({
        where: { id: packageId },
        data: { isDefault: true, isActive: true },
      });
      await tx.storeSubscription.updateMany({
        where: {
          status: StoreSubscriptionStatus.ACTIVE,
          expiresAt: { lte: now },
        },
        data: { status: StoreSubscriptionStatus.EXPIRED },
      });
      await tx.storeSubscription.updateMany({
        where: {
          status: StoreSubscriptionStatus.ACTIVE,
          planCode: "default",
        },
        data: { packageId },
      });
      const businesses = await tx.business.findMany({
        where: {
          deletedAt: null,
          storeSubscriptions: {
            none: {
              status: StoreSubscriptionStatus.ACTIVE,
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
          },
        },
        select: { id: true, ownerId: true },
      });
      if (businesses.length > 0) {
        await tx.storeSubscription.createMany({
          data: businesses.map((business) => ({
            businessId: business.id,
            userId: business.ownerId,
            packageId,
            planCode: "default",
            status: StoreSubscriptionStatus.ACTIVE,
            startedAt: now,
            expiresAt: null,
          })),
        });
      }
    });
  }

  async adminCreatePackage(dto: CreateStorePackageDto) {
    const slug = dto.slug?.trim() || slugify(dto.name);
    const existing = await this.prisma.storePackage.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException("این نامک قبلاً استفاده شده است");
    }
    const isDefault = dto.isDefault === true;
    const created = await this.prisma.storePackage.create({
      data: {
        slug,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        price: dto.price,
        durationDays: dto.durationDays,
        discount3Months: dto.discount3Months ?? 0,
        discount6Months: dto.discount6Months ?? 0,
        discount12Months: dto.discount12Months ?? 0,
        payPerUseEnabled: dto.payPerUseEnabled ?? false,
        payPerUseMarkupPercent: dto.payPerUseMarkupPercent ?? 0,
        displayRestrictions: dto.displayRestrictions
          ? (dto.displayRestrictions as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        features: dto.features?.length ? dto.features : Prisma.JsonNull,
        postingEnabled: dto.postingEnabled ?? false,
        isActive: isDefault ? true : (dto.isActive ?? true),
        isDefault,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    if (isDefault) {
      await this.applyDefaultPackage(created.id);
    }
    return created;
  }

  async adminUpdatePackage(id: string, dto: UpdateStorePackageDto) {
    const pack = await this.prisma.storePackage.findUnique({
      where: { id },
      select: { id: true, slug: true, isDefault: true },
    });
    if (!pack) {
      throw new NotFoundException("بسته یافت نشد");
    }
    if (dto.slug && dto.slug.trim() !== pack.slug) {
      const slug = dto.slug.trim();
      const clash = await this.prisma.storePackage.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (clash) {
        throw new ConflictException("این نامک قبلاً استفاده شده است");
      }
    }
    const makeDefault = dto.isDefault === true;
    const deactivate = dto.isActive === false && !makeDefault;
    if (pack.isDefault && deactivate) {
      throw new ConflictException(
        "اشتراک پیش‌فرض قابل غیرفعال‌سازی نیست؛ ابتدا اشتراک پیش‌فرض دیگری انتخاب کنید",
      );
    }
    const updated = await this.prisma.storePackage.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        slug: dto.slug?.trim(),
        description:
          dto.description === undefined ? undefined : dto.description.trim() || null,
        price: dto.price,
        durationDays: dto.durationDays,
        discount3Months: dto.discount3Months,
        discount6Months: dto.discount6Months,
        discount12Months: dto.discount12Months,
        payPerUseEnabled: dto.payPerUseEnabled,
        payPerUseMarkupPercent: dto.payPerUseMarkupPercent,
        displayRestrictions:
          dto.displayRestrictions === undefined
            ? undefined
            : (dto.displayRestrictions as Prisma.InputJsonValue),
        features:
          dto.features === undefined
            ? undefined
            : dto.features.length
              ? dto.features
              : Prisma.JsonNull,
        postingEnabled: dto.postingEnabled,
        isActive: makeDefault ? true : dto.isActive,
        isDefault: makeDefault
          ? true
          : dto.isDefault === false || deactivate
            ? false
            : undefined,
        sortOrder: dto.sortOrder,
      },
    });
    if (makeDefault) {
      await this.applyDefaultPackage(id);
    }
    return updated;
  }

  async adminRemovePackage(id: string) {
    const pack = await this.prisma.storePackage.findUnique({
      where: { id },
      select: { id: true, isDefault: true },
    });
    if (!pack) {
      throw new NotFoundException("بسته یافت نشد");
    }
    if (pack.isDefault) {
      throw new ConflictException(
        "اشتراک پیش‌فرض قابل حذف نیست؛ ابتدا اشتراک پیش‌فرض دیگری انتخاب کنید",
      );
    }
    const subscriptions = await this.prisma.storeSubscription.count({
      where: { packageId: id },
    });
    if (subscriptions > 0) {
      throw new ConflictException(
        "این بسته دارای اشتراک است و قابل حذف نیست؛ آن را غیرفعال کنید",
      );
    }
    await this.prisma.storePackage.delete({ where: { id } });
    return { id };
  }

  adminListSubscriptions() {
    return this.prisma.storeSubscription.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        status: true,
        startedAt: true,
        expiresAt: true,
        createdAt: true,
        user: { select: { id: true, fullName: true, phone: true } },
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            owner: { select: { id: true, fullName: true, phone: true } },
          },
        },
        package: {
          select: { id: true, slug: true, name: true, price: true, durationDays: true },
        },
      },
    });
  }

  private async ensureStore(userId: string) {
    const existing = await this.prisma.store.findUnique({
      where: { ownerId: userId },
      select: { id: true },
    });
    if (existing) {
      return existing;
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { fullName: true },
    });
    const name = user?.fullName ? `فروشگاه ${user.fullName}` : "فروشگاه من";
    return this.prisma.store.create({
      data: {
        ownerId: userId,
        name,
        slug: slugify(name),
      },
      select: { id: true },
    });
  }

  /**
   * Charges due hourly usage for a pay-per-use subscription. Called lazily on
   * public business views; each elapsed hour is charged once. If the wallet
   * cannot cover the charge the subscription is expired.
   */
  async chargeHourlyUsageIfDue(businessId: string): Promise<void> {
    const subscription = await this.prisma.storeSubscription.findFirst({
      where: {
        businessId,
        status: StoreSubscriptionStatus.ACTIVE,
        planCode: "hourly",
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userId: true,
        hourlyRate: true,
        lastChargedAt: true,
        startedAt: true,
        package: { select: { name: true } },
      },
    });
    if (!subscription) {
      return;
    }
    const hourMs = 60 * 60 * 1000;
    const now = new Date();
    const last = subscription.lastChargedAt ?? subscription.startedAt;
    const hours = Math.floor((now.getTime() - last.getTime()) / hourMs);
    if (hours < 1) {
      return;
    }
    const claimed = await this.prisma.storeSubscription.updateMany({
      where: { id: subscription.id, lastChargedAt: subscription.lastChargedAt },
      data: { lastChargedAt: now },
    });
    if (claimed.count === 0) {
      return;
    }
    const rate = subscription.hourlyRate ?? 0;
    if (rate <= 0) {
      return;
    }
    const charge = await this.wallet.tryChargeUsage(
      subscription.userId,
      rate * hours,
      `USG-${subscription.id}-${now.getTime()}`,
      `مصرف ${hours} ساعت ${subscription.package.name}`,
    );
    if (!charge) {
      await this.prisma.storeSubscription.update({
        where: { id: subscription.id },
        data: { status: StoreSubscriptionStatus.EXPIRED },
      });
      await this.assignDefaultSubscription(
        businessId,
        subscription.userId,
      ).catch(() => undefined);
    }
  }

  async getDisplayRestrictions(businessId: string) {
    const subscription = await this.prisma.storeSubscription.findFirst({
      where: this.activeSubscriptionWhere(businessId),
      orderBy: { createdAt: "desc" },
      select: { package: { select: { displayRestrictions: true } } },
    });
    if (subscription) {
      return normalizeRestrictions(subscription.package.displayRestrictions);
    }
    const defaultPackage = await this.prisma.storePackage.findFirst({
      where: { isDefault: true, isActive: true },
      select: { displayRestrictions: true },
    });
    return normalizeRestrictions(defaultPackage?.displayRestrictions);
  }

  async assignDefaultSubscription(businessId: string, ownerId?: string) {
    const defaultPackage = await this.prisma.storePackage.findFirst({
      where: { isDefault: true, isActive: true },
      select: { id: true },
    });
    if (!defaultPackage) {
      return;
    }
    const existing = await this.prisma.storeSubscription.findFirst({
      where: this.activeSubscriptionWhere(businessId),
      orderBy: { createdAt: "desc" },
      select: { id: true, planCode: true, packageId: true },
    });
    if (existing) {
      if (
        existing.planCode === "default" &&
        existing.packageId !== defaultPackage.id
      ) {
        await this.prisma.storeSubscription.update({
          where: { id: existing.id },
          data: { packageId: defaultPackage.id },
        });
      }
      return;
    }
    const owner =
      ownerId ??
      (
        await this.prisma.business.findFirst({
          where: { id: businessId, deletedAt: null },
          select: { ownerId: true },
        })
      )?.ownerId;
    if (!owner) {
      return;
    }
    await this.prisma.storeSubscription.create({
      data: {
        businessId,
        userId: owner,
        packageId: defaultPackage.id,
        planCode: "default",
        status: StoreSubscriptionStatus.ACTIVE,
        startedAt: new Date(),
        expiresAt: null,
      },
    });
  }

  private async assertBusinessOwner(userId: string, businessId: string) {
    const access = await this.access.resolve(
      userId,
      businessId,
      "SUBSCRIPTION_MANAGE",
    );
    return access.business;
  }

  async assertActive(userId: string) {
    const access = await this.getStoreAccess(userId);
    if (!access.hasAccess) {
      throw new ForbiddenException(
        "برای دسترسی به پنل فروشگاه ابتدا برای کسب‌وکار خود اشتراک تهیه کنید",
      );
    }
  }

  async requireStore(userId: string) {
    await this.assertActive(userId);
    const store = await this.prisma.store.findUnique({
      where: { ownerId: userId },
      select: { id: true, name: true, phone: true },
    });
    if (!store) {
      throw new NotFoundException("فروشگاه یافت نشد");
    }
    return store;
  }
}
