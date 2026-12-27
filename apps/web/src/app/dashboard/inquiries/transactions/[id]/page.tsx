"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, Printer } from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import { apiRequest, type InquiryInvoiceData } from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { fa, formatToman } from "@/lib/utils";

const TYPE_LABEL: Record<string, string> = {
  IDENTITY: "استعلام هویتی",
  SHAHKAR: "شاهکار (تطابق موبایل و کد ملی)",
  CARD: "کارت بانکی (تطابق + شبا)",
};

const STATUS_LABEL: Record<string, string> = {
  SUCCESS: "موفق",
  FAILED: "ناموفق",
  PENDING: "در انتظار",
  PAID: "پرداخت‌شده",
  RUNNING: "در حال انجام",
};

function formatDate(value: string | null): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("fa-IR", {
        year: "numeric",
        month: "long",
        day: "2-digit",
      });
}

function inputSummary(type: string, input: Record<string, unknown>): string {
  if (type === "IDENTITY") {
    return `کد ملی ${input.nationalCode ?? "—"}`;
  }
  if (type === "SHAHKAR") {
    return `موبایل ${input.mobile ?? "—"}`;
  }
  return `کارت ${input.cardNumber ?? "—"}`;
}

export default function InquiryInvoicePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { user, loading } = useCurrentUser();
  const [invoice, setInvoice] = useState<InquiryInvoiceData | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || !id) {
      return;
    }
    let cancelled = false;
    apiRequest<InquiryInvoiceData>(`/me/inquiries/transactions/${id}`)
      .then((data) => {
        if (!cancelled) setInvoice(data);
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
  }, [user, id]);

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  if (error || !invoice) {
    return (
      <PanelLayout
        variant="user"
        title="فاکتور استعلام"
        userName={user.fullName}
        roleLabel="کاربر"
      >
        <Card className="p-6 text-center">
          <p className="text-sm text-destructive">
            {error || "فاکتور یافت نشد"}
          </p>
          <Link
            href="/dashboard/inquiries"
            className="mt-3 inline-flex items-center gap-1 text-sm text-brand hover:underline"
          >
            <ArrowRight className="size-4" />
            بازگشت به استعلامی‌های من
          </Link>
        </Card>
      </PanelLayout>
    );
  }

  return (
    <PanelLayout
      variant="user"
      title="فاکتور رسمی استعلام"
      subtitle="صورتحساب استعلام‌های هویتی، شاهکار و بانکی"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href="/dashboard/inquiries"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          بازگشت به استعلامی‌های من
        </Link>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer className="size-4" />
          چاپ / دانلود
        </Button>
      </div>

      <Card className="print-invoice overflow-hidden">
        <div className="bg-gradient-to-l from-primary to-primary/80 px-6 py-6 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-lg font-bold">شمالی‌کارت</p>
              <p className="mt-1 text-xs opacity-80">
                پلتفرم استعلام و احراز هویت
              </p>
            </div>
            <div className="text-end">
              <p className="text-sm font-semibold">فاکتور رسمی</p>
              <p dir="ltr" className="mt-1 font-mono text-xs opacity-90">
                {invoice.invoiceNumber}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 border-b border-border px-6 py-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">تاریخ صدور</p>
            <p className="mt-1 text-sm font-medium">
              {formatDate(invoice.paidAt ?? invoice.createdAt)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">وضعیت پرداخت</p>
            <div className="mt-1">
              <Badge variant="success">پرداخت‌شده</Badge>
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">شماره پیگیری</p>
            <p dir="ltr" className="mt-1 font-mono text-xs">
              {invoice.reference}
            </p>
          </div>
        </div>

        <div className="border-b border-border px-6 py-5">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">
            خریدار
          </p>
          <p className="text-sm font-medium">{invoice.user.fullName}</p>
          <p dir="ltr" className="mt-1 text-xs text-muted-foreground">
            {invoice.user.phone ?? "—"}
          </p>
          {invoice.user.nationalId ? (
            <p className="mt-1 text-xs text-muted-foreground">
              کد ملی: {fa(invoice.user.nationalId)}
            </p>
          ) : null}
        </div>

        <div className="px-6 py-5">
          <div className="responsive-table">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 text-start font-medium">استعلام</th>
                  <th className="py-2 text-start font-medium">مشخصات</th>
                  <th className="py-2 text-start font-medium">وضعیت</th>
                  <th className="py-2 text-start font-medium">مبلغ</th>
                </tr>
              </thead>
              <tbody>
                {invoice.requests.map((request) => (
                  <tr key={request.id} className="border-b border-border/60">
                    <td data-label="استعلام" className="py-3 font-medium">
                      {TYPE_LABEL[request.type] ?? request.type}
                    </td>
                    <td
                      data-label="مشخصات"
                      dir="ltr"
                      className="py-3 text-xs text-muted-foreground"
                    >
                      {inputSummary(
                        request.type,
                        request.input as Record<string, unknown>,
                      )}
                    </td>
                    <td data-label="وضعیت" className="py-3 text-xs">
                      {STATUS_LABEL[request.status] ?? request.status}
                    </td>
                    <td data-label="مبلغ" className="py-3 font-medium">
                      {request.price > 0 ? formatToman(request.price) : "رایگان"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex flex-col items-end gap-2 border-t border-border pt-4">
            <div className="flex w-full max-w-xs items-center justify-between text-sm">
              <span className="text-muted-foreground">جمع کل</span>
              <span className="font-bold">
                {invoice.amount > 0 ? formatToman(invoice.amount) : "رایگان"}
              </span>
            </div>
            <div className="flex w-full max-w-xs items-center justify-between text-xs text-muted-foreground">
              <span>روش پرداخت</span>
              <span>
                {invoice.gateway === "FAKE"
                  ? "درگاه آزمایشی (شبیه‌سازی‌شده)"
                  : invoice.gateway}
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-border bg-muted/30 px-6 py-4 text-xs leading-6 text-muted-foreground">
          این فاکتور به‌صورت الکترونیکی صادر شده و بدون مهر و امضا معتبر است.
          در صورت هرگونه مغایرت با پشتیبانی شمالی‌کارت تماس بگیرید.
        </div>
      </Card>
    </PanelLayout>
  );
}
