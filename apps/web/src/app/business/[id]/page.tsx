"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  MessageSquare,
  MousePointerClick,
  Pencil,
  Star,
  Target,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import { StatCard } from "@/components/ui/stat-card";
import { apiRequest, type BusinessDashboardData } from "@/lib/api";
import { hasBusinessAccess } from "@/lib/business-permissions";
import { useCurrentUser } from "@/lib/use-session";
import { fa } from "@/lib/utils";

const statusMap = {
  ACTIVE: { label: "تأییدشده", variant: "success" as const, icon: CheckCircle2 },
  PENDING: { label: "در انتظار تأیید", variant: "warning" as const, icon: Clock },
  REJECTED: { label: "ردشده", variant: "danger" as const, icon: XCircle },
  SUSPENDED: { label: "غیرفعال", variant: "outline" as const, icon: XCircle },
};

const planLabels: Record<string, string> = {
  monthly: "ماهانه",
  quarterly: "سه ماهه",
  semiannual: "شش ماهه",
  yearly: "یک ساله",
  hourly: "به ازای مصرف (ساعتی)",
  default: "رایگان",
};

export default function BusinessPanelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [business, setBusiness] = useState<BusinessDashboardData | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      return;
    }
    let cancelled = false;
    apiRequest<BusinessDashboardData>(`/businesses/mine/${id}/dashboard`)
      .then((data) => {
        if (!cancelled) {
          setBusiness(data);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError((caught as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFetching(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  if (error || !business) {
    return (
      <PanelLayout
        variant="business"
        businessId={id}
        title="پنل کسب‌وکار"
        userName={user.fullName}
        roleLabel="کسب‌وکار"
      >
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error || "کسب‌وکار یافت نشد"}
        </p>
      </PanelLayout>
    );
  }

  const status = statusMap[business.status];
  const StatusIcon = status.icon;
  const subscription = business.subscription;
  const hasBoost = business.activeBoosts.length > 0;
  const canEdit = hasBusinessAccess(business.access, "BUSINESS_EDIT");
  const canManageBoosts = hasBusinessAccess(business.access, "BOOSTS_MANAGE");
  const canManageSubscription = hasBusinessAccess(
    business.access,
    "SUBSCRIPTION_MANAGE",
  );
  const isDelegated = business.access && !business.access.isOwner;

  return (
    <PanelLayout
      variant="business"
      businessId={business.id}
      title={business.name}
      subtitle="پنل مدیریت کسب‌وکار"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={status.variant} className="gap-1.5 px-3 py-1">
            <StatusIcon className="size-3.5" />
            {status.label}
          </Badge>
          {isDelegated ? (
            <Badge variant="brand" className="px-3 py-1">
              دسترسی ادمین
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit ? (
            <Link href={`/business/${business.id}/edit`}>
              <Button variant="secondary" size="sm">
                <Pencil className="size-4" />
                ویرایش اطلاعات
              </Button>
            </Link>
          ) : null}
          {business.status === "ACTIVE" ? (
            <Link
              href={`/businesses/${business.publicCode ?? business.slug}`}
              target="_blank"
            >
              <Button variant="outline" size="sm">
                <ExternalLink className="size-4" />
                صفحه عمومی
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      {business.status === "PENDING" ? (
        <p className="mb-5 rounded-xl bg-warning/15 px-3 py-2 text-sm text-warning">
          کسب‌وکار شما ثبت شد و پس از تأیید ادمین در سایت نمایش داده می‌شود.
        </p>
      ) : null}

      {business.status === "REJECTED" && business.rejectionReason ? (
        <p className="mb-5 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          دلیل رد: {business.rejectionReason}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="لایک‌ها"
          value={fa(business.stats.likes)}
          icon={Heart}
          tone="danger"
        />
        <StatCard
          label="نظرات"
          value={fa(business.stats.reviews)}
          icon={MessageSquare}
          tone="brand"
        />
        <StatCard
          label="امتیاز"
          value={
            business.stats.ratingAverage > 0
              ? `${fa(business.stats.ratingAverage.toFixed(1))} از ۵`
              : "—"
          }
          icon={Star}
          tone="warning"
        />
        <StatCard
          label="بازدید"
          value={fa(business.stats.views)}
          hint={`بازدید ۳۰ روز اخیر: ${fa(business.stats.viewsLast30Days)}`}
          icon={Eye}
          tone="success"
        />
        <StatCard
          label="کلیک‌ها"
          value={fa(business.stats.clicks)}
          hint={`کلیک ۳۰ روز اخیر: ${fa(business.stats.clicksLast30Days)}`}
          icon={MousePointerClick}
          tone="brand"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>جایگاه نمایش در لیست</CardTitle>
            {canManageBoosts ? (
              <Link
                href={`/business/${business.id}/boosts`}
                className="text-xs font-medium text-brand hover:underline"
              >
                افزایش بازدید
              </Link>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
              <span className="flex items-center gap-2 text-muted-foreground">
                <TrendingUp className="size-4 text-brand" strokeWidth={1.75} />
                کسب‌وکار در لیست کسب‌وکارها
              </span>
              <span className="font-semibold">
                رتبه {fa(business.rank.businesses)} از {fa(business.rank.total)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
              <span className="flex items-center gap-2 text-muted-foreground">
                <TrendingUp className="size-4 text-brand" strokeWidth={1.75} />
                کارت ویزیت در کارت‌ها
              </span>
              <span className="font-semibold">
                رتبه {fa(business.rank.cards)} از {fa(business.rank.total)}
              </span>
            </div>
            {hasBoost ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {business.activeBoosts.map((boost) => (
                  <Badge key={boost.id} variant="success" className="gap-1">
                    {boost.package.slug === "targeted-ladder" ? (
                      <Target className="size-3.5" />
                    ) : (
                      <TrendingUp className="size-3.5" />
                    )}
                    {boost.package.name}
                    {boost.package.isOneTime
                      ? " · یک‌بار"
                      : boost.remainingDays !== null &&
                          boost.remainingDays !== undefined
                        ? ` · ${fa(boost.remainingDays)} روز`
                        : ""}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                با فعال‌سازی نردبان، کسب‌وکار شما در صدر لیست‌ها نمایش داده
                می‌شود.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>اشتراک کسب‌وکار</CardTitle>
            {canManageSubscription ? (
              <Link
                href={`/business/${business.id}/subscription`}
                className="text-xs font-medium text-brand hover:underline"
              >
                مدیریت اشتراک
              </Link>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!subscription ? (
              <p className="rounded-xl bg-warning/10 px-3 py-2 text-warning">
                این کسب‌وکار اشتراک فعالی ندارد. برای فعال‌سازی اشتراک اقدام
                کنید.
              </p>
            ) : subscription.isFree ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    {subscription.package.name}
                  </span>
                  <Badge variant="outline">رایگان</Badge>
                </div>
                {subscription.limitations.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-muted-foreground">
                    {subscription.limitations.map((limitation) => (
                      <li
                        key={limitation}
                        className="flex items-start gap-1.5"
                      >
                        <XCircle className="mt-0.5 size-3.5 shrink-0 text-warning" />
                        <span>{limitation}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    امکانات نمایشی شما محدود به نسخه رایگان است.
                  </p>
                )}
                {canManageSubscription ? (
                  <Link href={`/business/${business.id}/subscription`}>
                    <Button size="sm" className="w-full sm:w-auto">
                      ارتقا به اشتراک حرفه‌ای
                    </Button>
                  </Link>
                ) : null}
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    {subscription.package.name}
                  </span>
                  <Badge variant="success">فعال</Badge>
                </div>
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <p>
                    نحوه پرداخت:{" "}
                    <span className="font-medium text-foreground">
                      {planLabels[subscription.planCode] ??
                        subscription.planCode}
                    </span>
                  </p>
                  <p>
                    مدت باقی‌مانده:{" "}
                    <span className="font-medium text-foreground">
                      {subscription.remainingDays !== null
                        ? `${fa(subscription.remainingDays)} روز`
                        : "بدون محدودیت زمانی"}
                    </span>
                  </p>
                </div>
                {subscription.needsRenewal ? (
                  <div className="rounded-xl bg-warning/15 px-3 py-2 text-xs text-warning">
                    <p className="font-medium">
                      کمتر از ۵ روز تا پایان اشتراک باقی مانده است.
                    </p>
                    {canManageSubscription ? (
                      <Link
                        href={`/business/${business.id}/subscription`}
                        className="mt-1 inline-block font-semibold underline"
                      >
                        همین حالا تمدید کنید
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>افزایش بازدید</CardTitle>
            {canManageBoosts ? (
              <Link
                href={`/business/${business.id}/boosts`}
                className="text-xs font-medium text-brand hover:underline"
              >
                مدیریت افزایش بازدید
              </Link>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {hasBoost ? (
              <div className="space-y-2">
                {business.activeBoosts.map((boost) => (
                  <div
                    key={boost.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"
                  >
                    <span className="flex items-center gap-2">
                      {boost.package.slug === "targeted-ladder" ? (
                        <Target className="size-4 text-success" />
                      ) : (
                        <TrendingUp className="size-4 text-success" />
                      )}
                      {boost.package.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {boost.package.isOneTime
                        ? "یک‌بار (بدون انقضا)"
                        : boost.remainingDays !== null &&
                            boost.remainingDays !== undefined
                          ? `${fa(boost.remainingDays)} روز مانده`
                          : "فعال"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                هنوز بسته افزایش بازدید فعالی ندارید. با نردبان، کسب‌وکار شما در
                صدر لیست‌ها قرار می‌گیرد.
              </p>
            )}
            {canManageBoosts ? (
              <Link href={`/business/${business.id}/boosts`}>
                <Button variant="outline" size="sm">
                  <TrendingUp className="size-4" />
                  مشاهده بسته‌های افزایش بازدید
                </Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>اطلاعات کسب‌وکار</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 border-b border-border pb-2">
              <span className="text-muted-foreground">شهر</span>
              <span className="font-medium">{business.city?.name ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-2">
              <span className="text-muted-foreground">دسته‌بندی</span>
              <span className="font-medium">
                {business.category?.name ?? "—"}
              </span>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-2">
              <span className="text-muted-foreground">شماره تماس</span>
              <span className="font-medium">{business.phone ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-2">
              <span className="text-muted-foreground">مدیر</span>
              <span className="font-medium">
                {business.managerName ?? "—"}
              </span>
            </div>
            <div>
              <p className="mb-1 text-muted-foreground">آدرس</p>
              <p className="leading-7">{business.address ?? "—"}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </PanelLayout>
  );
}
