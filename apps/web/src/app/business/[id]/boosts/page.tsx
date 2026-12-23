"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  CreditCard,
  Eye,
  History,
  Info,
  Megaphone,
  MousePointerClick,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { BannerAdsPanel } from "@/components/business/banner-ads-panel";
import { BoostIcon } from "@/components/business/boost-icon";
import { BoostVideoGuide } from "@/components/business/boost-video-guide";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type BoostPackageData,
  type BoostPurchaseResponse,
  type BusinessBoostsResponse,
  type BusinessDashboardData,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { hasBusinessAccess } from "@/lib/business-permissions";
import { fa, formatToman } from "@/lib/utils";

const statusLabels: Record<string, string> = {
  ACTIVE: "فعال",
  SCHEDULED: "زمان‌بندی‌شده",
  EXPIRED: "منقضی‌شده",
  CANCELED: "لغوشده",
};

const methodLabels: Record<string, string> = {
  GATEWAY: "پرداخت آنلاین",
  WALLET: "کیف پول",
  FREE: "رایگان",
};

export default function BusinessBoostsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [dashboard, setDashboard] = useState<BusinessDashboardData | null>(
    null,
  );
  const [data, setData] = useState<BusinessBoostsResponse | null>(null);
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("");
  const [requestedTab, setRequestedTab] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    pack: BoostPackageData;
    method: "gateway" | "wallet";
    scheduledStartAt: string;
    scheduledEndAt: string | null;
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const [dashboardData, boostsData] = await Promise.all([
        apiRequest<BusinessDashboardData>(`/businesses/mine/${id}/dashboard`),
        apiRequest<BusinessBoostsResponse>(`/businesses/mine/${id}/boosts`),
      ]);
      setDashboard(dashboardData);
      setData(boostsData);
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
    const tab = search.get("tab");
    if (tab) {
      setRequestedTab(tab);
    }
    const payment = search.get("payment");
    if (!payment) {
      return;
    }
    if (payment === "success") {
      setNotice(
        tab === "banner-ads"
          ? "پرداخت بنر تبلیغاتی انجام شد؛ اکنون می‌توانید بنر را با هوش مصنوعی بسازید."
          : "پرداخت با موفقیت انجام شد و بسته افزایش بازدید فعال شد.",
      );
      void load();
    } else if (payment === "failed") {
      setError("پرداخت ناموفق بود یا لغو شد.");
    }
    const clean = new URLSearchParams();
    if (tab) clean.set("tab", tab);
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${clean.toString() ? `?${clean.toString()}` : ""}`,
    );
  }, [load]);

  useEffect(() => {
    if (!data || !dashboard) {
      return;
    }
    const list = data?.packages ?? [];
    const canManageBoosts = hasBusinessAccess(
      dashboard.access,
      "BOOSTS_MANAGE",
    );
    const canManageBannerAds = hasBusinessAccess(
      dashboard.access,
      "BANNER_ADS_MANAGE",
    );
    const available = [
      ...(canManageBoosts ? list.map((pack) => pack.slug) : []),
      ...(canManageBannerAds ? ["banner-ads"] : []),
      ...(canManageBoosts ? ["history"] : []),
    ];
    const desired =
      requestedTab && available.includes(requestedTab)
        ? requestedTab
        : activeTab && available.includes(activeTab)
          ? activeTab
          : available[0];
    if (desired && desired !== activeTab) {
      setActiveTab(desired);
    }
    if (requestedTab) {
      setRequestedTab(null);
    }
  }, [activeTab, dashboard, data, requestedTab]);

  function changeTab(next: string) {
    setActiveTab(next);
    try {
      const params = new URLSearchParams(window.location.search);
      params.set("tab", next);
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}?${params.toString()}`,
      );
    } catch {
      // Ignore history failures.
    }
  }

  async function purchase(
    pack: BoostPackageData,
    method: "gateway" | "wallet",
    confirmSchedule = false,
  ) {
    setBusy(`${pack.slug}:${method}`);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<BoostPurchaseResponse>(
        `/businesses/mine/${id}/boosts/${pack.slug}/purchase`,
        {
          method: "POST",
          body: JSON.stringify({ method, confirmSchedule }),
        },
      );
      if (result.mode === "confirmation") {
        setConfirmation({
          pack,
          method,
          scheduledStartAt: result.scheduledStartAt ?? "",
          scheduledEndAt: result.scheduledEndAt ?? null,
          message:
            result.message ??
            "ظرفیت نمایش هم‌زمان تبلیغات تکمیل است. با تأیید، تبلیغ شما از زمان اعلام‌شده به‌صورت خودکار فعال می‌شود.",
        });
        return;
      }
      if (result.mode === "gateway" && result.paymentUrl) {
        window.location.assign(result.paymentUrl);
        return;
      }
      if (result.boost) {
        const start = new Date(result.boost.startedAt).toLocaleString("fa-IR");
        const end = result.boost.expiresAt
          ? new Date(result.boost.expiresAt).toLocaleString("fa-IR")
          : null;
        setNotice(
          result.boost.status === "SCHEDULED"
            ? `بسته «${result.boost.package.name}» ثبت شد و از ${start}${end ? ` تا ${end}` : ""} نمایش داده می‌شود.`
            : `بسته «${result.boost.package.name}» با موفقیت فعال شد.`,
        );
      } else {
        setNotice(
          method === "wallet"
            ? "بسته افزایش بازدید از کیف پول خریداری و فعال شد."
            : "بسته افزایش بازدید با موفقیت فعال شد.",
        );
      }
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function confirmPurchase() {
    if (!confirmation) {
      return;
    }
    const current = confirmation;
    setConfirmation(null);
    await purchase(current.pack, current.method, true);
  }

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  const packages = data?.packages ?? [];
  const activeBoosts = data?.activeBoosts ?? [];
  const history = data?.history ?? [];
  const rank = dashboard?.rank;
  const canManageBoosts = hasBusinessAccess(
    dashboard?.access,
    "BOOSTS_MANAGE",
  );
  const canManageBannerAds = hasBusinessAccess(
    dashboard?.access,
    "BANNER_ADS_MANAGE",
  );
  const boostTabs = [
    ...(canManageBoosts
      ? packages.map((pack) => ({
          key: pack.slug,
          label: pack.name,
          icon: <BoostIcon slug={pack.slug} className="size-4" />,
        }))
      : []),
    ...(canManageBannerAds
      ? [
          {
            key: "banner-ads",
            label: "بنر تبلیغاتی",
            icon: <Megaphone className="size-4" />,
          },
        ]
      : []),
    ...(canManageBoosts
      ? [
          {
            key: "history",
            label: "تاریخچه",
            icon: <History className="size-4" />,
          },
        ]
      : []),
  ];

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="افزایش بازدید"
      subtitle="جایگاه کسب‌وکار خود را در لیست‌ها ارتقا دهید"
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

      {rank ? (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>جایگاه نمایش در لیست</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
              <span className="flex items-center gap-2 text-muted-foreground">
                <TrendingUp className="size-4 text-brand" strokeWidth={1.75} />
                کسب‌وکار در لیست کسب‌وکارها
              </span>
              <span className="font-semibold">
                رتبه {fa(rank.businesses)} از {fa(rank.total)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
              <span className="flex items-center gap-2 text-muted-foreground">
                <TrendingUp className="size-4 text-brand" strokeWidth={1.75} />
                کارت ویزیت در کارت‌ها
              </span>
              <span className="font-semibold">
                رتبه {fa(rank.cards)} از {fa(rank.total)}
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {activeBoosts.length > 0 ? (
        <Card className="mb-6 border-success/40 bg-success/5">
          <CardContent className="flex flex-wrap items-center gap-2 p-4">
            <span className="text-sm font-semibold">بسته‌های فعال:</span>
            {activeBoosts.map((boost) => (
              <Badge key={boost.id} variant="success" className="gap-1">
                <BoostIcon
                  slug={boost.package.slug}
                  className="size-3.5"
                />
                {boost.package.name}
                {boost.status === "SCHEDULED"
                  ? ` · انتشار ${new Date(boost.startedAt).toLocaleDateString("fa-IR")}${
                      boost.expiresAt
                        ? ` تا ${new Date(boost.expiresAt).toLocaleDateString("fa-IR")}`
                        : ""
                    }`
                  : boost.package.isOneTime
                  ? " · یک‌بار"
                  : boost.remainingDays !== null &&
                      boost.remainingDays !== undefined
                    ? ` · ${fa(boost.remainingDays)} روز`
                    : ""}
              </Badge>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted/30 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {boostTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={activeTab === tab.key}
            onClick={() => changeTab(tab.key)}
            className={
              activeTab === tab.key
                ? "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-background px-3 py-2 text-xs font-medium text-foreground shadow-sm"
                : "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            }
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "banner-ads" ? (
        <BannerAdsPanel businessId={id} />
      ) : activeTab === "history" ? (
        <Card>
          <CardHeader>
            <CardTitle>تاریخچه افزایش بازدید</CardTitle>
            <p className="text-xs leading-6 text-muted-foreground">
              گزارش بازدید و کلیک هر خرید، دوره فعال بودن بسته را با دوره
              مشابه قبل از خرید (بدون بسته) مقایسه می‌کند تا میزان تأثیر آن
              مشخص شود.
            </p>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                هنوز سابقه‌ای برای افزایش بازدید این کسب‌وکار ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {history.map((item) => {
                  const report = item.report;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border px-3 py-2.5 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <BoostIcon
                            slug={item.package.slug}
                            className="size-4 text-brand"
                          />
                          <span className="font-medium">
                            {item.package.name}
                          </span>
                          <Badge
                            variant={
                              item.status === "ACTIVE"
                                ? "success"
                                : item.status === "SCHEDULED"
                                  ? "warning"
                                  : "outline"
                            }
                          >
                            {statusLabels[item.status] ?? item.status}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span>
                            {methodLabels[item.paymentMethod] ??
                              item.paymentMethod}
                          </span>
                          <span>{formatToman(item.amount)}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3.5" />
                            {item.status === "SCHEDULED"
                              ? `انتشار از ${new Date(item.startedAt).toLocaleDateString("fa-IR")}${
                                  item.expiresAt
                                    ? ` تا ${new Date(item.expiresAt).toLocaleDateString("fa-IR")}`
                                    : ""
                                }`
                              : item.expiresAt
                                ? `تا ${new Date(item.expiresAt).toLocaleDateString("fa-IR")}`
                                : item.package.isOneTime
                                  ? "یک‌بار (بدون انقضا)"
                                  : "بدون محدودیت"}
                          </span>
                        </div>
                      </div>
                      {report ? (
                        <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-2.5 text-xs sm:grid-cols-4">
                          <span className="inline-flex items-center gap-1.5">
                            <Eye
                              className="size-3.5 text-brand"
                              strokeWidth={1.75}
                            />
                            بازدید: {fa(report.views)}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MousePointerClick
                              className="size-3.5 text-brand"
                              strokeWidth={1.75}
                            />
                            کلیک: {fa(report.clicks)}
                          </span>
                          <span>
                            بازدید پایه (بدون خرید):{" "}
                            {fa(report.baselineViews)}
                          </span>
                          <span className="font-semibold text-foreground">
                            افزایش بازدید:{" "}
                            {report.increasePercent === null
                              ? "—"
                              : `${fa(report.increasePercent)}٪`}
                          </span>
                          {report.clickRate !== null ? (
                            <span>
                              نرخ کلیک: {fa(report.clickRate)}٪
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : packages.length === 0 ? (
        <Card className="px-6 py-12 text-center text-sm text-muted-foreground">
          هنوز بسته افزایش بازدید تعریف نشده است.
        </Card>
      ) : (
        <div className="grid gap-5">
          {packages
            .filter((pack) => pack.slug === activeTab)
            .map((pack) => {
            const features = pack.features ?? [];
            const rules = pack.rules ?? [];
            const currentBoost = activeBoosts.find(
              (boost) => boost.package.slug === pack.slug,
            );
            const isActive = currentBoost?.status === "ACTIVE";
            const isQueued = currentBoost?.status === "SCHEDULED";
            const isFree = pack.price <= 0;
            const isLadder =
              pack.slug === "ladder" || pack.slug === "targeted-ladder";
            const isScheduledPackage =
              pack.slug === "top-ad" || pack.slug === "featured";
            return (
              <Card key={pack.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{pack.name}</h3>
                      {isActive ? (
                        <Badge variant="success">فعال</Badge>
                      ) : null}
                      {isQueued ? (
                        <Badge variant="warning">زمان‌بندی‌شده</Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {pack.isOneTime || isLadder
                        ? "یک‌بار (بدون انقضا)"
                        : `${fa(pack.durationDays)} روز اعتبار`}
                    </p>
                  </div>
                  <span className="rounded-lg bg-accent p-2 text-accent-foreground">
                    <BoostIcon slug={pack.slug} className="size-5" />
                  </span>
                </div>

                {pack.description ? (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {pack.description}
                  </p>
                ) : null}

                {features.length > 0 ? (
                  <ul className="mt-4 space-y-2 text-sm">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-success" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {pack.slug === "top-ad" ? (
                  <p className="mt-3 rounded-xl bg-accent/50 px-3 py-2 text-xs text-accent-foreground">
                    حداکثر {fa(pack.maxSlots ?? 1)} کارت تبلیغاتی به‌صورت
                    هم‌زمان در صدر لیست نمایش داده می‌شود.
                  </p>
                ) : null}
                {pack.slug === "in-list-ad" ? (
                  <p className="mt-3 rounded-xl bg-accent/50 px-3 py-2 text-xs text-accent-foreground">
                    نمایش یک تبلیغ بعد از هر {fa(pack.insertEvery ?? 5)} کارت
                    عادی در لیست.
                  </p>
                ) : null}
                {pack.slug === "featured" ? (
                  <p className="mt-3 rounded-xl bg-accent/50 px-3 py-2 text-xs text-accent-foreground">
                    حداکثر {fa(pack.maxSlots ?? 1)} کسب‌وکار به‌صورت هم‌زمان در
                    کادر «ویژه‌ها» نمایش داده می‌شود. مدت نمایش هر جایگاه{" "}
                    {fa(pack.durationDays)} روز است.
                  </p>
                ) : null}

                {rules.length > 0 ? (
                  <div className="mt-4 rounded-xl border border-border bg-muted/40 p-3">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Info className="size-3.5 text-brand" strokeWidth={1.75} />
                      قوانین این بسته
                    </p>
                    <ul className="space-y-1.5 text-xs leading-5 text-muted-foreground">
                      {rules.map((rule) => (
                        <li key={rule} className="flex items-start gap-1.5">
                          <span className="mt-2 size-1 shrink-0 rounded-full bg-brand" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <BoostVideoGuide slug={pack.slug} />

                <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                  <span className="text-xs text-muted-foreground">
                    {isQueued
                      ? "خرید جایگاه دیگر"
                      : pack.isOneTime || isLadder
                      ? isActive
                        ? "خرید مجدد"
                        : "خرید یک‌بار"
                      : isActive
                        ? "تمدید بسته"
                        : "خرید بسته"}
                  </span>
                  <span className="text-lg font-bold">
                    {isFree ? "رایگان" : formatToman(pack.price)}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {isFree ? (
                    <Button
                      className="w-full"
                      loading={busy === `${pack.slug}:gateway`}
                      onClick={() => void purchase(pack, "gateway")}
                    >
                      فعال‌سازی رایگان
                    </Button>
                  ) : (
                    <>
                      <Button
                        className="flex-1"
                        loading={busy === `${pack.slug}:gateway`}
                        onClick={() => void purchase(pack, "gateway")}
                      >
                        <CreditCard className="size-4" />
                        پرداخت آنلاین
                      </Button>
                      <Button
                        className="flex-1"
                        variant="outline"
                        loading={busy === `${pack.slug}:wallet`}
                        onClick={() => void purchase(pack, "wallet")}
                      >
                        <Wallet className="size-4" />
                        پرداخت از کیف پول
                      </Button>
                    </>
                  )}
                </div>
                {isScheduledPackage ? (
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    اگر ظرفیت هم‌زمان تکمیل باشد، زمان انتشار و پایان نمایش
                    قبل از پرداخت به شما نمایش داده می‌شود.
                  </p>
                ) : null}
              </Card>
            );
            })}
        </div>
      )}

      {confirmation ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            confirmation.pack.slug === "featured"
              ? "تأیید زمان انتشار ویژه‌ها"
              : "تأیید زمان فعال‌سازی تبلیغات"
          }
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setConfirmation(null);
            }
          }}
        >
          <div className="w-full rounded-t-3xl border-t border-border bg-card p-5 shadow-xl sm:max-w-md sm:rounded-2xl sm:border">
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-warning/15 p-2 text-warning">
                <AlertTriangle className="size-5" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-base font-semibold">
                  {confirmation.pack.slug === "featured"
                    ? "زمان انتشار و پایان نمایش ویژه"
                    : "هشدار زمان فعال‌سازی تبلیغات"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {confirmation.message}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2 rounded-xl bg-muted/50 p-3 text-sm">
              <p className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {confirmation.pack.slug === "featured"
                    ? "زمان انتشار"
                    : "زمان فعال‌سازی"}
                </span>
                <span className="font-semibold">
                  {confirmation.scheduledStartAt
                    ? new Date(
                        confirmation.scheduledStartAt,
                      ).toLocaleString("fa-IR")
                    : "—"}
                </span>
              </p>
              {confirmation.scheduledEndAt ? (
                <p className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">پایان نمایش</span>
                  <span className="font-semibold">
                    {new Date(
                      confirmation.scheduledEndAt,
                    ).toLocaleString("fa-IR")}
                  </span>
                </p>
              ) : null}
            </div>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setConfirmation(null)}
              >
                انصراف
              </Button>
              <Button onClick={() => void confirmPurchase()}>
                {confirmation.pack.price > 0
                  ? "تأیید و پرداخت"
                  : "تأیید و فعال‌سازی"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </PanelLayout>
  );
}
