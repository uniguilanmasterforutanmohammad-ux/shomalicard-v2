"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Loader2, Receipt } from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type PaymentData,
  type PaymentStatus,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { fa, formatToman } from "@/lib/utils";

const statusLabels: Record<PaymentStatus, string> = {
  PAID: "پرداخت‌شده",
  PENDING: "در انتظار پرداخت",
  FAILED: "ناموفق",
  REFUNDED: "مسترد‌شده",
};

const statusVariants: Record<
  PaymentStatus,
  "success" | "warning" | "danger" | "default"
> = {
  PAID: "success",
  PENDING: "warning",
  FAILED: "danger",
  REFUNDED: "default",
};

function formatDate(value: string | null): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function BusinessTransactionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [payments, setPayments] = useState<PaymentData[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const data = await apiRequest<PaymentData[]>(
        `/businesses/mine/${id}/payments`,
      );
      setPayments(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, [id]);

  useEffect(() => {
    if (user) {
      void load();
    }
  }, [user, load]);

  if (loading || !user) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="تراکنش‌ها"
      subtitle="تمامی تراکنش‌های این کسب‌وکار"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {fetching ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : payments.length === 0 ? (
        <Card className="px-6 py-12 text-center text-sm text-muted-foreground">
          <Receipt className="mx-auto mb-3 size-8 opacity-50" />
          هنوز تراکنشی برای این کسب‌وکار ثبت نشده است.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="responsive-table">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">فاکتور</th>
                  <th className="px-4 py-3 text-start font-medium">بسته</th>
                  <th className="px-4 py-3 text-start font-medium">مبلغ</th>
                  <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                  <th className="px-4 py-3 text-start font-medium">درگاه</th>
                  <th className="px-4 py-3 text-start font-medium">تاریخ</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr
                    key={payment.id}
                    className="border-b border-border last:border-0"
                  >
                    <td data-label="فاکتور" className="px-4 py-3">
                      <span dir="ltr" className="font-mono text-xs">
                        {payment.invoiceNumber}
                      </span>
                    </td>
                    <td data-label="بسته" className="px-4 py-3">
                      {payment.packageName}
                    </td>
                    <td data-label="مبلغ" className="px-4 py-3 font-medium">
                      {payment.amount > 0
                        ? formatToman(payment.amount)
                        : "رایگان"}
                    </td>
                    <td data-label="وضعیت" className="px-4 py-3">
                      <Badge variant={statusVariants[payment.status]}>
                        {statusLabels[payment.status]}
                      </Badge>
                    </td>
                    <td
                      data-label="درگاه"
                      className="px-4 py-3 text-xs text-muted-foreground"
                    >
                      {payment.gateway}
                    </td>
                    <td
                      data-label="تاریخ"
                      className="px-4 py-3 text-xs text-muted-foreground"
                    >
                      {formatDate(payment.paidAt ?? payment.createdAt)}
                    </td>
                    <td data-label="" className="px-4 py-3">
                      <Link
                        href={`/dashboard/transactions/${payment.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                      >
                        <FileText className="size-3.5" />
                        فاکتور
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {payments.length > 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          مجموع {fa(payments.length)} تراکنش
        </p>
      ) : null}
    </PanelLayout>
  );
}
