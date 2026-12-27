"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Eye, Loader2, X } from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiRequest, type BusinessCardData, type Paginated } from "@/lib/api";
import { cn, fa } from "@/lib/utils";

const STATUS_TABS = [
  { value: "", label: "همه" },
  { value: "PENDING", label: "در انتظار" },
  { value: "ACTIVE", label: "تأییدشده" },
  { value: "REJECTED", label: "ردشده" },
  { value: "SUSPENDED", label: "غیرفعال" },
] as const;

const statusMap: Record<
  BusinessCardData["status"],
  { label: string; variant: "success" | "warning" | "danger" | "outline" }
> = {
  ACTIVE: { label: "تأییدشده", variant: "success" },
  PENDING: { label: "در انتظار", variant: "warning" },
  REJECTED: { label: "ردشده", variant: "danger" },
  SUSPENDED: { label: "غیرفعال", variant: "outline" },
};

function AdminBusinesses() {
  const [status, setStatus] = useState("");
  const [items, setItems] = useState<BusinessCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async (nextStatus: string) => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ pageSize: "50" });
      if (nextStatus) query.set("status", nextStatus);
      const result = await apiRequest<Paginated<BusinessCardData>>(
        `/admin/businesses?${query.toString()}`,
      );
      setItems(result.items);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(status);
  }, [load, status]);

  async function decide(id: string, next: "ACTIVE" | "REJECTED") {
    setBusy(id);
    setError("");
    try {
      await apiRequest(`/admin/businesses/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: next,
          ...(next === "REJECTED"
            ? { rejectionReason: "اطلاعات نیاز به اصلاح دارد" }
            : {}),
        }),
      });
      await load(status);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="کسب‌وکارها"
      subtitle="پیش‌نمایش، ویرایش و تأیید کسب‌وکارها قبل از انتشار"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-4 flex flex-wrap gap-1 rounded-xl bg-muted p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatus(tab.value)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              status === tab.value
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
          موردی با این وضعیت وجود ندارد.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="responsive-table">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">کسب‌وکار</th>
                  <th className="px-4 py-3 text-start font-medium">مدیر</th>
                  <th className="px-4 py-3 text-start font-medium">شهر</th>
                  <th className="px-4 py-3 text-start font-medium">دسته</th>
                  <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                  <th className="px-4 py-3 text-start font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {items.map((business) => {
                  const badge = statusMap[business.status];
                  return (
                    <tr
                      key={business.id}
                      className="border-b border-border last:border-0 hover:bg-muted/40"
                    >
                      <td data-label="کسب‌وکار" className="px-4 py-3 font-medium">
                        {business.name}
                      </td>
                      <td
                        data-label="مدیر"
                        className="px-4 py-3 text-muted-foreground"
                      >
                        {business.managerName || "—"}
                      </td>
                      <td
                        data-label="شهر"
                        className="px-4 py-3 text-muted-foreground"
                      >
                        {business.city?.name || "—"}
                      </td>
                      <td
                        data-label="دسته"
                        className="px-4 py-3 text-muted-foreground"
                      >
                        {business.category?.name || "—"}
                      </td>
                      <td data-label="وضعیت" className="px-4 py-3">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </td>
                      <td data-label="عملیات" className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Link href={`/admin/businesses/${business.id}`}>
                            <Button size="sm" variant="secondary">
                              <Eye className="size-4" />
                              بررسی
                            </Button>
                          </Link>
                          {business.status === "PENDING" ||
                          business.status === "REJECTED" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy === business.id}
                              onClick={() => void decide(business.id, "ACTIVE")}
                            >
                              <Check className="size-4" />
                              تأیید
                            </Button>
                          ) : null}
                          {business.status === "PENDING" ||
                          business.status === "ACTIVE" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy === business.id}
                              onClick={() => void decide(business.id, "REJECTED")}
                            >
                              <X className="size-4" />
                              رد
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {fa(items.length)} مورد نمایش داده شد.
      </p>
    </PanelLayout>
  );
}

export default function AdminBusinessesPage() {
  return (
    <AdminGate>
      <AdminBusinesses />
    </AdminGate>
  );
}
