"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Package,
  Receipt,
  ShoppingBag,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  apiRequest,
  type BusinessSubscriptionResponse,
  type StorePackageData,
  type StorePurchaseResponse,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { fa, formatToman } from "@/lib/utils";

export default function BusinessSubscriptionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [data, setData] = useState<BusinessSubscriptionResponse | null>(null);
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [planChoice, setPlanChoice] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const result = await apiRequest<BusinessSubscriptionResponse>(
        `/store/businesses/${id}/subscription`,
      );
      setData(result);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, [id]);

  useEffect(() => {
    if (!user) {
      return;
    }
    void load();
  }, [user, load]);

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const payment = search.get("payment");
    if (!payment) {
      return;
    }
    if (payment === "success") {
      setNotice("پرداخت با موفقیت انجام شد و اشتراک کسب‌وکار به‌روزرسانی شد.");
      void load();
    } else if (payment === "failed") {
      setError("پرداخت ناموفق بود یا لغو شد.");
    }
    window.history.replaceState({}, "", window.location.pathname);
  }, [load]);

  async function purchase(pack: StorePackageData, plan: string) {
    setBusy(`${pack.slug}:${plan}`);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<StorePurchaseResponse>(
        `/store/businesses/${id}/packages/${pack.slug}/purchase`,
        {
          method: "POST",
          body: JSON.stringify({ plan }),
        },
      );
      if (result.mode === "gateway") {
        window.location.assign(result.paymentUrl);
        return;
      }
      setNotice(
        plan === "hourly"
          ? "اشتراک ساعتی فعال شد و هزینه از کیف پول کسر شد."
          : "اشتراک کسب‌وکار با موفقیت فعال شد.",
      );
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  const active = data?.subscription ?? null;
  const packages = data?.packages ?? [];
  const activeIsFree = Boolean(
    active?.package.isDefault || active?.planCode === "default",
  );

  function actionLabel(pack: StorePackageData, chosen: string) {
    if (chosen === "hourly") {
      return "شروع اشتراک ساعتی";
    }
    if (!active) {
      return "خرید و فعال‌سازی";
    }
    if (active.package.slug === pack.slug) {
      return "تمدید اشتراک";
    }
    if (pack.price > active.package.price) {
      return "ارتقا";
    }
    return "تغییر اشتراک";
  }

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="اشتراک کسب‌وکار"
      subtitle="وضعیت اشتراک این کسب‌وکار را مشاهده، تمدید یا ارتقا دهید"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <div className="mb-4">
        <Link
          href={`/business/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          بازگشت به پنل کسب‌وکار
        </Link>
      </div>

      {active ? (
        <Card className="mb-6 border-success/40 bg-success/5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-success/15 p-2 text-success">
                <ShoppingBag className="size-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{active.package.name}</p>
                  {activeIsFree ? (
                    <Badge variant="success">اشتراک فعال</Badge>
                  ) : (
                    <Badge variant="success">فعال</Badge>
                  )}
                </div>
                {!activeIsFree ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {active.expiresAt
                      ? `اعتبار تا ${new Date(active.expiresAt).toLocaleDateString("fa-IR")}`
                      : "بدون محدودیت زمانی"}
                  </p>
                ) : null}
              </div>
            </div>
            <Link href={`/business/${id}`}>
              <Button variant="outline">
                <Receipt className="size-4" />
                پنل کسب‌وکار
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="mb-6 border-warning/40 bg-warning/10 p-5">
          <p className="text-sm text-warning">
            این کسب‌وکار هنوز اشتراک فعالی ندارد. برای استفاده از امکانات، یکی از
            اشتراک‌های زیر را تهیه کنید.
          </p>
        </Card>
      )}

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      {packages.length === 0 ? (
        <Card className="px-6 py-12 text-center text-sm text-muted-foreground">
          هنوز اشتراکی تعریف نشده است.
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {packages.map((pack) => {
            const features = (pack.features ?? []) as string[];
            const isActive = active?.package.slug === pack.slug;
            const isFreePack = Boolean(pack.isDefault) || pack.price === 0;
            const plans = pack.plans ?? [];
            const chosen = planChoice[pack.slug] ?? "monthly";
            const chosenPlan = plans.find((plan) => plan.code === chosen);
            const busyKey = `${pack.slug}:${chosen}`;
            return (
              <Card key={pack.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{pack.name}</h3>
                      {pack.isDefault && !isFreePack ? (
                        <Badge variant="outline">پیش‌فرض</Badge>
                      ) : null}
                    </div>
                    {!isFreePack ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {pack.durationDays} روز اعتبار
                      </p>
                    ) : null}
                  </div>
                  <span className="rounded-lg bg-accent p-2 text-accent-foreground">
                    <Package className="size-5" />
                  </span>
                </div>

                {pack.description && !isFreePack ? (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {pack.description}
                  </p>
                ) : null}

                {features.length > 0 && !isFreePack ? (
                  <ul className="mt-4 space-y-2 text-sm">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-success" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {isFreePack ? (
                  <div className="mt-5 border-t border-border pt-4">
                    <div className="rounded-xl bg-success/10 px-3 py-2 text-center text-sm font-medium text-success">
                      {isActive ? "اشتراک فعال" : "اشتراک رایگان"}
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 space-y-2 border-t border-border pt-4">
                    {plans.map((plan) => {
                      const selected = chosen === plan.code;
                      return (
                        <button
                          key={plan.code}
                          type="button"
                          onClick={() =>
                            setPlanChoice((current) => ({
                              ...current,
                              [pack.slug]: plan.code,
                            }))
                          }
                          className={
                            selected
                              ? "flex w-full items-center justify-between rounded-xl border border-brand bg-brand/5 px-3 py-2 text-sm"
                              : "flex w-full items-center justify-between rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted"
                          }
                        >
                          <span>{plan.label}</span>
                          <span className="flex items-center gap-2">
                            {plan.discountPercent > 0 ? (
                              <Badge variant="success">
                                {fa(plan.discountPercent)}٪ تخفیف
                              </Badge>
                            ) : null}
                            <span className="font-semibold">
                              {plan.amount > 0
                                ? formatToman(plan.amount)
                                : "رایگان"}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                    {pack.payPerUse?.enabled ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPlanChoice((current) => ({
                            ...current,
                            [pack.slug]: "hourly",
                          }))
                        }
                        className={
                          chosen === "hourly"
                            ? "flex w-full items-center justify-between rounded-xl border border-brand bg-brand/5 px-3 py-2 text-sm"
                            : "flex w-full items-center justify-between rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted"
                        }
                      >
                        <span>ساعتی (از کیف پول)</span>
                        <span className="font-semibold">
                          {formatToman(pack.payPerUse.hourlyRate)} / ساعت
                        </span>
                      </button>
                    ) : null}
                    <Button
                      className="w-full"
                      loading={busy === busyKey}
                      variant={isActive ? "secondary" : "primary"}
                      onClick={() => void purchase(pack, chosen)}
                    >
                      {actionLabel(pack, chosen)}
                      {chosenPlan ? ` — ${chosenPlan.label}` : ""}
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </PanelLayout>
  );
}
