"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Users,
  Wallet,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import { StatCard } from "@/components/ui/stat-card";
import {
  apiRequest,
  type BusinessDetailData,
  type TuitionOverviewData,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { fa, formatToman } from "@/lib/utils";

const statusLabel: Record<string, string> = {
  PAID: "پرداخت‌شده",
  PENDING: "در انتظار",
  CANCELED: "لغوشده",
};

export default function TuitionOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [overview, setOverview] = useState<TuitionOverviewData | null>(null);
  const [business, setBusiness] = useState<BusinessDetailData | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) {
      return;
    }
    let cancelled = false;
    Promise.all([
      apiRequest<TuitionOverviewData>(`/businesses/mine/${id}/tuition/overview`),
      apiRequest<BusinessDetailData>(`/businesses/mine/${id}`),
    ])
      .then(([data, biz]) => {
        if (!cancelled) {
          setOverview(data);
          setBusiness(biz);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError((caught as Error).message);
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  if (error || !overview) {
    return (
      <PanelLayout
        variant="business"
        businessId={id}
        title="مدیریت شهریه"
        userName={user.fullName}
        roleLabel="کسب‌وکار"
      >
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error || "خطا در بارگذاری"}
        </p>
        <Link href={`/business/${id}/packages`}>
          <Button>فعال‌سازی بسته مدیریت شهریه</Button>
        </Link>
      </PanelLayout>
    );
  }

  const joinUrl =
    business && typeof window !== "undefined"
      ? `${window.location.origin}/businesses/${business.publicCode ?? business.slug}/join`
      : "";

  async function copyJoinUrl() {
    if (!joinUrl) return;
    await navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="مدیریت شهریه"
      subtitle={`دوره ${fa(overview.period.year)}/${fa(overview.period.month)}`}
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="شهریه‌پردازان فعال"
          value={fa(overview.members)}
          icon={Users}
        />
        <StatCard
          label="دریافت‌شده این ماه"
          value={formatToman(overview.paidAmount)}
          hint={`${fa(overview.paidCount)} پرداخت`}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label="در انتظار پرداخت"
          value={formatToman(overview.pendingAmount)}
          hint={`${fa(overview.pendingCount)} مورد`}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="بسته"
          value="مدیریت شهریه"
          icon={Wallet}
          tone="brand"
        />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link href={`/business/${id}/tuition/members`}>
          <Card className="h-full transition-colors hover:border-brand/50">
            <CardContent className="flex items-center gap-3 p-5">
              <Users className="size-6 text-brand" />
              <div>
                <p className="font-semibold">شهریه‌پردازان</p>
                <p className="text-xs text-muted-foreground">
                  افزودن عضو، مشاهده لیست و وضعیت
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/business/${id}/tuition/payments`}>
          <Card className="h-full transition-colors hover:border-brand/50">
            <CardContent className="flex items-center gap-3 p-5">
              <CreditCard className="size-6 text-brand" />
              <div>
                <p className="font-semibold">پرداخت‌ها و سوابق</p>
                <p className="text-xs text-muted-foreground">
                  ثبت پرداخت ماهانه و پیگیری وضعیت
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>لینک عضویت شهریه‌پردازان</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            این لینک را به شهریه‌پردازان بدهید تا با کد ملی ثبت‌نام کنند و به
            لیست اعضای کسب‌وکار اضافه شوند.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              readOnly
              dir="ltr"
              value={joinUrl}
              className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm"
            />
            <Button variant="secondary" onClick={() => void copyJoinUrl()}>
              <Copy className="size-4" />
              {copied ? "کپی شد" : "کپی لینک"}
            </Button>
            <Link href={`/business/${id}/tuition/settings`}>
              <Button variant="outline">تنظیمات و کارت بانکی</Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>آخرین پرداخت‌ها</CardTitle>
        </CardHeader>
        <CardContent>
          {overview.recentPayments.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              هنوز پرداختی ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2">
              {overview.recentPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
                >
                  <span className="font-medium">
                    {payment.member?.user.fullName ?? "—"}
                  </span>
                  <span className="text-muted-foreground">
                    {fa(payment.periodYear)}/{fa(payment.periodMonth)}
                  </span>
                  <span>{formatToman(payment.amount)}</span>
                  <span className="text-xs text-muted-foreground">
                    {statusLabel[payment.status] ?? payment.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PanelLayout>
  );
}
