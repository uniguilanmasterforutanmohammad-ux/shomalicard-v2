"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, Loader2, PlugZap, Save, XCircle } from "lucide-react";
import { StorePage } from "@/components/store/store-page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  apiRequest,
  type DeliveryConnectResult,
  type DeliveryCityData,
  type DeliveryDisconnectResult,
  type DeliverySettingData,
  type DeliveryTestResult,
} from "@/lib/api";

function DeliverySettings() {
  const [setting, setSetting] = useState<DeliverySettingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cities, setCities] = useState<DeliveryCityData[]>([]);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    baseUrl: "",
    apiKey: "",
    signingSecret: "",
    webhookSecret: "",
    isEnabled: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<DeliverySettingData>("/store/delivery/setting");
      setSetting(data);
      setForm((current) => ({
        ...current,
        baseUrl: current.baseUrl || data.baseUrl,
        isEnabled: data.isEnabled,
      }));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = {
        baseUrl: form.baseUrl.trim(),
        isEnabled: form.isEnabled,
      };
      if (form.apiKey.trim()) {
        payload.apiKey = form.apiKey.trim();
      }
      if (form.signingSecret.trim()) {
        payload.signingSecret = form.signingSecret.trim();
      }
      if (form.webhookSecret.trim()) {
        payload.webhookSecret = form.webhookSecret.trim();
      }
      const updated = await apiRequest<DeliverySettingData>("/store/delivery/setting", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setSetting(updated);
      setForm((current) => ({
        ...current,
        apiKey: "",
        signingSecret: "",
        webhookSecret: "",
        isEnabled: updated.isEnabled,
      }));
      setNotice("تنظیمات ارسال ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function test() {
    setTesting(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<DeliveryTestResult>("/store/delivery/test", {
        method: "POST",
      });
      setCities(result.cities);
      if (result.ok) {
        setNotice(result.message);
      } else {
        setError(result.message);
      }
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setTesting(false);
    }
  }

  async function copyWebhook() {
    if (!setting?.webhookUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(setting.webhookUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function connect() {
    setConnecting(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<DeliveryConnectResult>("/store/delivery/connect", {
        method: "POST",
      });
      setSetting(result.setting);
      setCities(result.test.cities);
      setForm((current) => ({
        ...current,
        apiKey: "",
        signingSecret: "",
        webhookSecret: "",
        isEnabled: result.setting.isEnabled,
      }));
      setNotice(
        result.test.ok
          ? result.partner?.alreadyProvisioned
            ? result.partner?.emailSynced
              ? "اتصال قبلی تأیید شد و ایمیل مالک روی حساب رهیاب ثبت شد."
              : "این فروشگاه از قبل به رهیاب متصل است."
            : result.partner?.adopted
              ? "کسب‌وکار موجود شما در رهیاب به این فروشگاه متصل شد."
              : "فروشگاه با موفقیت به رهیاب متصل شد."
          : `اتصال ثبت شد ولی تست ناموفق بود: ${result.test.message}`,
      );
      if (!result.test.ok) {
        setError(result.test.message);
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setConnecting(false);
    }
  }

  async function reconnect() {
    setReconnecting(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<DeliveryConnectResult>("/store/delivery/reconnect", {
        method: "POST",
      });
      setSetting(result.setting);
      setCities(result.test.cities);
      setForm((current) => ({
        ...current,
        apiKey: "",
        signingSecret: "",
        webhookSecret: "",
        isEnabled: result.setting.isEnabled,
      }));
      setNotice("کلید API و کلید وبهوک چرخش داده شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setReconnecting(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("اتصال این فروشگاه به رهیاب قطع شود؟")) {
      return;
    }
    setDisconnecting(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<DeliveryDisconnectResult>("/store/delivery/connect", {
        method: "DELETE",
      });
      setSetting(result.setting);
      setCities([]);
      setForm((current) => ({ ...current, isEnabled: false }));
      setNotice(
        result.remoteRevoked
          ? "اتصال قطع و کلیدها در رهیاب باطل شد."
          : "اتصال از این فروشگاه قطع شد.",
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setDisconnecting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">اتصال خودکار به رهیاب</h3>
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              setting?.isEnabled
                ? "bg-success/10 text-success"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {setting?.isEnabled ? "متصل" : "متصل نیست"}
          </span>
        </div>
        <p className="mb-4 text-xs leading-6 text-muted-foreground">
          با یک کلیک، رهیاب برای این فروشگاه حساب کسب‌وکار، کلید API و وبهوک
          می‌سازد و کلیدها را خودکار ذخیره می‌کند. برای این کار شماره تماس
          فروشگاه باید در «تنظیمات فروشگاه» وارد شده باشد.
        </p>
        {setting && !setting.ownerEmail ? (
          <p className="mb-4 rounded-xl bg-warning/10 px-3 py-2 text-xs leading-6 text-warning">
            ایمیل حساب کاربری شما خالی است؛ در این حالت ورود با «ایمیل + کد
            یکبارمصرف» به پنل رهیاب ممکن نیست. اگر ایمیل را تکمیل کنید، با همان
            ایمیل در رهیاب ثبت می‌شود.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void connect()} disabled={connecting}>
            {connecting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <PlugZap className="size-4" />
            )}
            اتصال خودکار به رهیاب
          </Button>
          <Button
            variant="outline"
            onClick={() => void reconnect()}
            disabled={reconnecting || !setting?.hasApiKey}
          >
            {reconnecting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            اتصال مجدد (چرخش کلید)
          </Button>
          <Button
            variant="outline"
            onClick={() => void disconnect()}
            disabled={disconnecting || !setting?.hasApiKey}
          >
            {disconnecting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <XCircle className="size-4" />
            )}
            قطع اتصال
          </Button>
        </div>
        {setting?.lastVerifiedAt ? (
          <p className="mt-3 text-xs text-muted-foreground">
            آخرین بررسی اتصال:{" "}
            {setting.lastVerifyOk ? (
              <span className="text-success">موفق</span>
            ) : (
              <span className="text-destructive">
                ناموفق — {setting.lastVerifyMessage ?? "خطای نامشخص"}
              </span>
            )}
          </p>
        ) : null}
      </Card>

      <Card className="p-5">
        <h3 className="mb-1 text-sm font-semibold">اتصال دستی (پیشرفته)</h3>
        <p className="mb-4 text-xs text-muted-foreground">
          اگر ترجیح می‌دهید کلید را خودتان در پنل رهیاب بسازید، آن را اینجا وارد
          کنید. تا وقتی «فعال» نباشد، گزینه ارسال با رهیاب در سفارش‌ها نمایش
          داده نمی‌شود.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="d-base">آدرس پایه API رهیاب</Label>
            <Input
              id="d-base"
              dir="ltr"
              value={form.baseUrl}
              onChange={(event) =>
                setForm((current) => ({ ...current, baseUrl: event.target.value }))
              }
            />
          </div>
          <div>
            <Label htmlFor="d-key">
              کلید API {setting?.hasApiKey ? `(${setting.apiKeyHint})` : ""}
            </Label>
            <Input
              id="d-key"
              dir="ltr"
              autoComplete="off"
              placeholder={setting?.hasApiKey ? "برای تغییر، مقدار جدید" : "dk_... "}
              value={form.apiKey}
              onChange={(event) =>
                setForm((current) => ({ ...current, apiKey: event.target.value }))
              }
            />
          </div>
          <div>
            <Label htmlFor="d-sign">
              کلید امضا (Signing Secret){" "}
              {setting?.hasSigningSecret ? `(${setting.signingSecretHint})` : ""}
            </Label>
            <Input
              id="d-sign"
              dir="ltr"
              autoComplete="off"
              placeholder={
                setting?.hasSigningSecret ? "برای تغییر، مقدار جدید" : "signing secret"
              }
              value={form.signingSecret}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  signingSecret: event.target.value,
                }))
              }
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="d-hook">
              کلید وبهوک (Webhook Secret){" "}
              {setting?.hasWebhookSecret ? `(${setting.webhookSecretHint})` : ""}
            </Label>
            <Input
              id="d-hook"
              dir="ltr"
              autoComplete="off"
              placeholder={
                setting?.hasWebhookSecret ? "برای تغییر، مقدار جدید" : "webhook secret"
              }
              value={form.webhookSecret}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  webhookSecret: event.target.value,
                }))
              }
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="size-4 accent-brand"
              checked={form.isEnabled}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  isEnabled: event.target.checked,
                }))
              }
            />
            ارسال با رهیاب برای این فروشگاه فعال باشد
          </label>
        </div>

        {error ? (
          <p className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="mt-4 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
            {notice}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => void test()} disabled={testing}>
            {testing ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <PlugZap className="size-4" />
            )}
            تست اتصال
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            ذخیره تنظیمات
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="mb-3 text-sm font-semibold">آدرس وبهوک این فروشگاه</h3>
        <div className="flex flex-wrap items-center gap-2">
          <code
            dir="ltr"
            className="min-w-0 flex-1 truncate rounded-xl bg-muted px-3 py-2 text-xs"
          >
            {setting?.webhookUrl}
          </code>
          <Button size="sm" variant="outline" onClick={() => void copyWebhook()}>
            <Copy className="size-4" />
            {copied ? "کپی شد" : "کپی"}
          </Button>
        </div>
        <ol className="mt-4 list-decimal space-y-1 ps-5 text-xs leading-6 text-muted-foreground">
          <li>در پنل رهیاب وارد حساب کسب‌وکار خود شوید.</li>
          <li>
            از بخش «کلیدهای API» یک کلید با دسترسی‌های
            <span dir="ltr"> orders:write, orders:read, cities:read, pricing:read, tracking:read </span>
            بسازید و کلید و Signing Secret را همین‌جا وارد کنید.
          </li>
          <li>در بخش Webhook، همین آدرس بالا را ثبت کنید و رویدادهای سفارش را انتخاب کنید.</li>
          <li>Webhook Secret را در فیلد مربوطه وارد و تنظیمات را ذخیره کنید.</li>
          <li>با «تست اتصال» از درستی کلیدها مطمئن شوید.</li>
        </ol>
      </Card>

      <Card className="p-5">
        <h3 className="mb-3 text-sm font-semibold">الزامات رهیاب برای ثبت ارسال</h3>
        <ul className="space-y-1 text-xs leading-6 text-muted-foreground">
          <li>
            • نام مبدأ و مقصد و شماره تماس <b>مقصد</b> الزامی است؛ شماره تماس
            مبدأ اختیاری است. شماره‌ها خودکار به قالب{" "}
            <span dir="ltr">09xxxxxxxxx</span> تبدیل می‌شوند (‏
            <span dir="ltr">+98912…</span>، <span dir="ltr">98912…</span> هم
            پذیرفته می‌شود).
          </li>
          <li>• مختصات مبدأ و مقصد باید داخل محدودهٔ فعال شهر باشد.</li>
          <li>
            • روش پرداخت «نقدی» کیف پول را درگیر نمی‌کند؛ برای «اعتبار کسب‌وکار»
            باید کیف پول رهیاب از قبل شارژ شده باشد.
          </li>
          <li>
            • وضعیت ارسال از وبهوک به‌روز می‌شود و اگر وبهوک نرسد، هر ۵ دقیقه
            همگام‌سازی خودکار انجام می‌شود.
          </li>
          <li>
            • برای لغو، از دکمهٔ «لغو ارسال» استفاده کنید؛ تا زمانی که سفارش تحویل
            نشده باشد امکان‌پذیر است.
          </li>
        </ul>
      </Card>

      <Card className="p-5">
        <h3 className="mb-3 text-sm font-semibold">شهرهای فعال رهیاب</h3>
        {setting?.lastVerifiedAt ? (
          <p className="mb-3 flex items-center gap-1 text-xs text-muted-foreground">
            {setting.lastVerifyOk ? (
              <CheckCircle2 className="size-3.5 text-success" />
            ) : (
              <XCircle className="size-3.5 text-destructive" />
            )}
            آخرین بررسی:{" "}
            {new Date(setting.lastVerifiedAt).toLocaleString("fa-IR")}
            {setting.lastVerifyMessage ? ` — ${setting.lastVerifyMessage}` : ""}
          </p>
        ) : null}
        {cities.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            برای مشاهده شهرها روی «تست اتصال» بزنید.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2 text-xs">
            {cities.map((city) => (
              <li key={city.id} className="rounded-lg bg-muted px-2 py-1">
                {city.name}
                {city.province ? ` — ${city.province}` : ""}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function StoreDeliveryPage() {
  return (
    <StorePage title="ارسال با رهیاب" subtitle="اتصال فروشگاه به سرویس ارسال رهیاب">
      <DeliverySettings />
    </StorePage>
  );
}
