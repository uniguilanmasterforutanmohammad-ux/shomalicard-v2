"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  MapPin,
  Phone,
  Store,
  Wallet,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import { StatCard } from "@/components/ui/stat-card";
import { apiRequest, type MyBusinessDetailData } from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { fa, formatToman } from "@/lib/utils";

const statusLabel: Record<string, string> = {
  PAID: "پرداخت‌شده",
  PENDING: "در انتظار پرداخت",
  CANCELED: "لغوشده",
};
const methodLabel: Record<string, string> = {
  CARD: "کارت به کارت",
  CASH: "نقدی",
  ONLINE: "آنلاین",
};

export default function MyBusinessDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [data, setData] = useState<MyBusinessDetailData | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    apiRequest<MyBusinessDetailData>(`/me/businesses/${id}`)
      .then((result) => {
        if (!cancelled) setData(result);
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

  if (error || !data) {
    return (
      <PanelLayout
        variant="user"
        title="جزئیات عضویت"
        userName={user.fullName}
        roleLabel="کاربر"
      >
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error || "عضویت یافت نشد"}
        </p>
      </PanelLayout>
    );
  }

  const paidCount = data.payments.filter((item) => item.status === "PAID").length;
  const pendingCount = data.payments.filter(
    (item) => item.status === "PENDING",
  ).length;

  return (
    <PanelLayout
      variant="user"
      title={data.business.name}
      subtitle="جزئیات عضویت و سوابق شهریه"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      <div className="mb-4">
        <Link
          href="/my/businesses"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          بازگشت به عضویت‌های من
        </Link>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span className="flex size-12 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground">
          {data.business.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.business.logoUrl}
              alt={data.business.name}
              width={48}
              height={48}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            <Store className="size-6" strokeWidth={1.6} />
          )}
        </span>
        <Badge variant={data.membership.status === "ACTIVE" ? "success" : "outline"}>
          {data.membership.status === "ACTIVE" ? "عضو فعال" : "غیرفعال"}
        </Badge>
        {data.business.city ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3.5" />
            {data.business.city}
          </span>
        ) : null}
        {data.business.phone ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Phone className="size-3.5" />
            <span dir="ltr">{data.business.phone}</span>
          </span>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="شهریه ماهانه"
          value={
            data.setting?.monthlyAmount
              ? formatToman(data.setting.monthlyAmount)
              : "—"
          }
          icon={Wallet}
          tone="brand"
        />
        <StatCard
          label="پرداخت‌های انجام‌شده"
          value={fa(paidCount)}
          icon={CreditCard}
          tone="success"
        />
        <StatCard
          label="در انتظار پرداخت"
          value={fa(pendingCount)}
          icon={CreditCard}
          tone="warning"
        />
        <StatCard
          label="روز سررسید"
          value={data.setting?.dueDay ? fa(data.setting.dueDay) : "—"}
          icon={Wallet}
        />
      </div>

      {data.bankCard ? (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>کارت واریز شهریه</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-medium">{data.bankCard.bankName}</p>
            <p dir="ltr" className="font-mono text-base tracking-wider">
              {data.bankCard.cardNumber}
            </p>
            <p className="text-xs text-muted-foreground">
              به نام {data.bankCard.accountHolder}
            </p>
            {data.bankCard.iban ? (
              <p dir="ltr" className="text-xs text-muted-foreground">
                {data.bankCard.iban}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>سوابق شهریه</CardTitle>
        </CardHeader>
        <CardContent>
          {data.payments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              هنوز پرداختی برای شما ثبت نشده است.
            </p>
          ) : (
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-2 text-start">دوره</th>
                    <th className="px-3 py-2 text-start">مبلغ</th>
                    <th className="px-3 py-2 text-start">روش</th>
                    <th className="px-3 py-2 text-start">وضعیت</th>
                    <th className="px-3 py-2 text-start">توضیح</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-b border-border last:border-0"
                    >
                      <td data-label="دوره" className="px-3 py-3">
                        {fa(payment.periodYear)}/{fa(payment.periodMonth)}
                      </td>
                      <td data-label="مبلغ" className="px-3 py-3">
                        {formatToman(payment.amount)}
                      </td>
                      <td
                        data-label="روش"
                        className="px-3 py-3 text-muted-foreground"
                      >
                        {payment.method
                          ? (methodLabel[payment.method] ?? payment.method)
                          : "—"}
                      </td>
                      <td data-label="وضعیت" className="px-3 py-3">
                        <Badge
                          variant={
                            payment.status === "PAID"
                              ? "success"
                              : payment.status === "PENDING"
                                ? "warning"
                                : "outline"
                          }
                        >
                          {statusLabel[payment.status] ?? payment.status}
                        </Badge>
                      </td>
                      <td
                        data-label="توضیح"
                        className="px-3 py-3 text-muted-foreground"
                      >
                        {payment.note ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </PanelLayout>
  );
}
