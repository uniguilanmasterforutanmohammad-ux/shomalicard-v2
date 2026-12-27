"use client";

import { type FormEvent, use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Plus, UserX } from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import { apiRequest, type TuitionMemberData } from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { fa, formatToman } from "@/lib/utils";

export default function TuitionMembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [members, setMembers] = useState<TuitionMemberData[]>([]);
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ fullName: "", nationalId: "", phone: "" });

  async function load() {
    const data = await apiRequest<TuitionMemberData[]>(
      `/businesses/mine/${id}/tuition/members`,
    );
    setMembers(data);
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
      await apiRequest(`/businesses/mine/${id}/tuition/members`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm({ fullName: "", nationalId: "", phone: "" });
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(member: TuitionMemberData) {
    setError("");
    try {
      await apiRequest(
        `/businesses/mine/${id}/tuition/members/${member.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
          }),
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
      title="شهریه‌پردازان"
      subtitle="مدیریت لیست اعضا بر اساس کد ملی"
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
          <CardTitle>افزودن شهریه‌پرداز</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="fullName">نام و نام خانوادگی</Label>
              <Input
                id="fullName"
                value={form.fullName}
                onChange={(event) =>
                  setForm({ ...form, fullName: event.target.value })
                }
                placeholder="مثال: سارا محمدی"
                required
              />
            </div>
            <div>
              <Label htmlFor="nationalId">کد ملی</Label>
              <Input
                id="nationalId"
                dir="ltr"
                inputMode="numeric"
                value={form.nationalId}
                onChange={(event) =>
                  setForm({ ...form, nationalId: event.target.value })
                }
                placeholder="0012345678"
                required
              />
            </div>
            <div>
              <Label htmlFor="phone">شماره موبایل</Label>
              <Input
                id="phone"
                dir="ltr"
                inputMode="tel"
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
                placeholder="09123456789"
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                افزودن به لیست
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>لیست اعضا ({fa(members.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              هنوز شهریه‌پردازی اضافه نشده است.
            </p>
          ) : (
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-start text-xs text-muted-foreground">
                    <th className="px-3 py-2 text-start">نام</th>
                    <th className="px-3 py-2 text-start">کد ملی</th>
                    <th className="px-3 py-2 text-start">موبایل</th>
                    <th className="px-3 py-2 text-start">آخرین پرداخت</th>
                    <th className="px-3 py-2 text-start">وضعیت</th>
                    <th className="px-3 py-2 text-start">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => {
                    const last = member.tuitionPayments[0];
                    return (
                      <tr
                        key={member.id}
                        className="border-b border-border last:border-0"
                      >
                        <td data-label="نام" className="px-3 py-3 font-medium">
                          {member.user.fullName}
                        </td>
                        <td data-label="کد ملی" className="px-3 py-3" dir="ltr">
                          {member.user.nationalId ?? "—"}
                        </td>
                        <td data-label="موبایل" className="px-3 py-3" dir="ltr">
                          {member.user.phone ?? "—"}
                        </td>
                        <td data-label="آخرین پرداخت" className="px-3 py-3">
                          {last
                            ? `${formatToman(last.amount)} (${fa(last.periodYear)}/${fa(last.periodMonth)})`
                            : "—"}
                        </td>
                        <td data-label="وضعیت" className="px-3 py-3">
                          <Badge
                            variant={
                              member.status === "ACTIVE" ? "success" : "outline"
                            }
                          >
                            {member.status === "ACTIVE" ? "فعال" : "غیرفعال"}
                          </Badge>
                        </td>
                        <td data-label="عملیات" className="px-3 py-3">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void toggle(member)}
                          >
                            <UserX className="size-4" />
                            {member.status === "ACTIVE" ? "غیرفعال" : "فعال"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </PanelLayout>
  );
}
