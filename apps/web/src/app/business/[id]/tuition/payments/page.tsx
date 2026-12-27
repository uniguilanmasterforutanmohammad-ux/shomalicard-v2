"use client";

import { type FormEvent, use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2, Plus } from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type TuitionMemberData,
  type TuitionPaymentData,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { currentJalali, fa, formatToman } from "@/lib/utils";

const statusLabel: Record<string, string> = {
  PAID: "پرداخت‌شده",
  PENDING: "در انتظار",
  CANCELED: "لغوشده",
};
const methodLabel: Record<string, string> = {
  CARD: "کارت به کارت",
  CASH: "نقدی",
  ONLINE: "آنلاین",
};

export default function TuitionPaymentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const today = useMemo(() => currentJalali(), []);
  const [members, setMembers] = useState<TuitionMemberData[]>([]);
  const [payments, setPayments] = useState<TuitionPaymentData[]>([]);
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    memberId: "",
    periodYear: String(today.year),
    periodMonth: String(today.month),
    amount: "",
    status: "PAID",
    method: "CARD",
    note: "",
  });

  async function load() {
    const [memberList, paymentList] = await Promise.all([
      apiRequest<TuitionMemberData[]>(
        `/businesses/mine/${id}/tuition/members`,
      ),
      apiRequest<TuitionPaymentData[]>(
        `/businesses/mine/${id}/tuition/payments`,
      ),
    ]);
    setMembers(memberList);
    setPayments(paymentList);
  }

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    load()
      .catch((caught: unknown) => {
        if (!cancelled) setError((caught as Error).message);
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiRequest(`/businesses/mine/${id}/tuition/payments`, {
        method: "POST",
        body: JSON.stringify({
          memberId: form.memberId,
          periodYear: Number(form.periodYear),
          periodMonth: Number(form.periodMonth),
          amount: Number(form.amount),
          status: form.status,
          method: form.method,
          ...(form.note.trim() ? { note: form.note.trim() } : {}),
        }),
      });
      setForm({ ...form, amount: "", note: "" });
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function markPaid(payment: TuitionPaymentData) {
    setError("");
    try {
      await apiRequest(
        `/businesses/mine/${id}/tuition/payments/${payment.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: "PAID" }),
        },
      );
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    }
  }

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="پرداخت‌های شهریه"
      subtitle="ثبت و پیگیری پرداخت‌های ماهانه"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <div className="mb-4">
        <Link
          href={`/business/${id}/tuition`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          بازگشت به مدیریت شهریه
        </Link>
      </div>

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>ثبت پرداخت</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Label htmlFor="member">شهریه‌پرداز</Label>
              <Select
                id="member"
                value={form.memberId}
                onChange={(event) =>
                  setForm({ ...form, memberId: event.target.value })
                }
                required
              >
                <option value="">انتخاب عضو</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.user.fullName} — {member.user.nationalId ?? "بدون کد ملی"}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="year">سال</Label>
              <Input
                id="year"
                dir="ltr"
                inputMode="numeric"
                value={form.periodYear}
                onChange={(event) =>
                  setForm({ ...form, periodYear: event.target.value })
                }
                required
              />
            </div>
            <div>
              <Label htmlFor="month">ماه</Label>
              <Select
                id="month"
                value={form.periodMonth}
                onChange={(event) =>
                  setForm({ ...form, periodMonth: event.target.value })
                }
              >
                {Array.from({ length: 12 }, (_, index) => index + 1).map(
                  (month) => (
                    <option key={month} value={month}>
                      {fa(month)}
                    </option>
                  ),
                )}
              </Select>
            </div>
            <div>
              <Label htmlFor="amount">مبلغ (تومان)</Label>
              <Input
                id="amount"
                dir="ltr"
                inputMode="numeric"
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
                placeholder="500000"
                required
              />
            </div>
            <div>
              <Label htmlFor="status">وضعیت</Label>
              <Select
                id="status"
                value={form.status}
                onChange={(event) =>
                  setForm({ ...form, status: event.target.value })
                }
              >
                <option value="PAID">پرداخت‌شده</option>
                <option value="PENDING">در انتظار</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="method">روش پرداخت</Label>
              <Select
                id="method"
                value={form.method}
                onChange={(event) =>
                  setForm({ ...form, method: event.target.value })
                }
              >
                <option value="CARD">کارت به کارت</option>
                <option value="CASH">نقدی</option>
                <option value="ONLINE">آنلاین</option>
              </Select>
            </div>
            <div className="sm:col-span-3">
              <Label htmlFor="note">توضیح (اختیاری)</Label>
              <Input
                id="note"
                value={form.note}
                onChange={(event) =>
                  setForm({ ...form, note: event.target.value })
                }
                placeholder="مثال: شهریه آذر"
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" disabled={saving || !form.memberId}>
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                ثبت پرداخت
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>سوابق پرداخت ({fa(payments.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              هنوز پرداختی ثبت نشده است.
            </p>
          ) : (
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-2 text-start">عضو</th>
                    <th className="px-3 py-2 text-start">دوره</th>
                    <th className="px-3 py-2 text-start">مبلغ</th>
                    <th className="px-3 py-2 text-start">روش</th>
                    <th className="px-3 py-2 text-start">وضعیت</th>
                    <th className="px-3 py-2 text-start">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-b border-border last:border-0"
                    >
                      <td data-label="عضو" className="px-3 py-3 font-medium">
                        {payment.member?.user.fullName ?? "—"}
                      </td>
                      <td data-label="دوره" className="px-3 py-3">
                        {fa(payment.periodYear)}/{fa(payment.periodMonth)}
                      </td>
                      <td data-label="مبلغ" className="px-3 py-3">
                        {formatToman(payment.amount)}
                      </td>
                      <td data-label="روش" className="px-3 py-3">
                        {payment.method
                          ? methodLabel[payment.method] ?? payment.method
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
                      <td data-label="عملیات" className="px-3 py-3">
                        {payment.status !== "PAID" ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void markPaid(payment)}
                          >
                            <Check className="size-4" />
                            ثبت پرداخت
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {payment.paidAt
                              ? new Date(payment.paidAt).toLocaleDateString(
                                  "fa-IR",
                                )
                              : "—"}
                          </span>
                        )}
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
