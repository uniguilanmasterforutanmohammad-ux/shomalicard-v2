"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  apiRequest,
  type NotificationSettingsData,
} from "@/lib/api";

export function NotificationPricingCard() {
  const [settings, setSettings] = useState<NotificationSettingsData | null>(
    null,
  );
  const [smsPrice, setSmsPrice] = useState("0");
  const [emailPrice, setEmailPrice] = useState("0");
  const [delay, setDelay] = useState("60");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiRequest<NotificationSettingsData>("/admin/notifications/settings")
      .then((data) => {
        if (!cancelled) {
          setSettings(data);
          setSmsPrice(String(data.smsPrice));
          setEmailPrice(String(data.emailPrice));
          setDelay(String(data.billingDelayMinutes));
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError((caught as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await apiRequest<NotificationSettingsData>(
        "/admin/notifications/settings",
        {
          method: "PATCH",
          body: JSON.stringify({
            smsPrice: Number(smsPrice),
            emailPrice: Number(emailPrice),
            billingDelayMinutes: Number(delay),
          }),
        },
      );
      setSettings(data);
      setNotice("تعرفه پیامک و ایمیل ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5 lg:col-span-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">
            تعرفه پیامک و ایمیل اطلاع‌رسانی
          </h3>
          <p className="text-xs text-muted-foreground">
            هزینه هر پیامک/ایمیل پس از مهلت تعیین‌شده از کیف پول کاربر کسر
            می‌شود.
          </p>
        </div>
        <Link
          href="/admin/notifications"
          className="text-xs font-medium text-brand hover:underline"
        >
          مدیریت قالب‌ها و رویدادها
        </Link>
      </div>
      {loading ? (
        <div className="flex justify-center py-4 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="pkg-sms-price">مبلغ هر پیامک (تومان)</Label>
            <Input
              id="pkg-sms-price"
              dir="ltr"
              inputMode="numeric"
              value={smsPrice}
              onChange={(event) => setSmsPrice(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="pkg-email-price">مبلغ هر ایمیل (تومان)</Label>
            <Input
              id="pkg-email-price"
              dir="ltr"
              inputMode="numeric"
              value={emailPrice}
              onChange={(event) => setEmailPrice(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="pkg-delay">مهلت کسر (دقیقه)</Label>
            <Input
              id="pkg-delay"
              dir="ltr"
              inputMode="numeric"
              value={delay}
              onChange={(event) => setDelay(event.target.value)}
            />
          </div>
        </div>
      )}
      {error ? (
        <p className="mt-2 text-xs text-destructive">{error}</p>
      ) : null}
      {notice ? (
        <p className="mt-2 text-xs text-success">{notice}</p>
      ) : null}
      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" onClick={() => void save()} disabled={busy || loading}>
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          ذخیره تعرفه
        </Button>
        {settings ? (
          <span className="text-[11px] text-muted-foreground">
            آخرین به‌روزرسانی:{" "}
            {new Date(settings.updatedAt).toLocaleString("fa-IR")}
          </span>
        ) : null}
      </div>
    </Card>
  );
}
