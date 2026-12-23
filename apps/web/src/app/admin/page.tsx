"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Clock,
  FileText,
  Flag,
  Loader2,
  Store,
  Users,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { apiRequest, type BusinessCardData, type Paginated } from "@/lib/api";
import { fa } from "@/lib/utils";

interface AdminStats {
  users: number;
  businesses: number;
  pendingBusinesses: number;
  pendingPosts: number;
  openReports: number;
}

function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [pending, setPending] = useState<BusinessCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<AdminStats>("/admin/stats"),
      apiRequest<Paginated<BusinessCardData>>(
        "/admin/businesses?status=PENDING&pageSize=5",
      ),
    ])
      .then(([statsData, pendingData]) => {
        if (!cancelled) {
          setStats(statsData);
          setPending(pendingData.items);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError((caught as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PanelLayout
      variant="admin"
      title="داشبورد ادمین"
      subtitle="نمای کلی پلتفرم و صف بررسی کسب‌وکارها"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-10 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <StatCard label="کاربران" value={fa(stats?.users ?? 0)} icon={Users} />
            <StatCard
              label="کسب‌وکارهای فعال"
              value={fa(stats?.businesses ?? 0)}
              icon={Store}
              tone="success"
            />
            <StatCard
              label="در انتظار تأیید"
              value={fa(stats?.pendingBusinesses ?? 0)}
              icon={Clock}
              tone="warning"
            />
            <StatCard
              label="پست‌های در انتظار"
              value={fa(stats?.pendingPosts ?? 0)}
              icon={FileText}
              tone="warning"
            />
            <StatCard
              label="کل کسب‌وکارها"
              value={fa((stats?.businesses ?? 0) + (stats?.pendingBusinesses ?? 0))}
              icon={Building2}
              tone="brand"
            />
            <StatCard
              label="گزارش‌های باز"
              value={fa(stats?.openReports ?? 0)}
              icon={Flag}
              tone="danger"
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex items-center justify-between">
                <CardTitle>کسب‌وکارهای در انتظار بررسی</CardTitle>
                <Link
                  href="/admin/businesses?status=PENDING"
                  className="text-sm font-medium text-brand hover:underline"
                >
                  مشاهده همه
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {pending.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    کسب‌وکاری در انتظار بررسی نیست.
                  </p>
                ) : (
                  pending.map((business) => (
                    <Link
                      key={business.id}
                      href={`/admin/businesses/${business.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 hover:bg-muted"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{business.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {business.managerName || "—"} ·{" "}
                          {business.city?.name || "—"}
                        </p>
                      </div>
                      <Badge variant="warning">در انتظار</Badge>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>مدیریت سریع</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Link
                  href="/admin/approvals"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  صف تأییدها
                </Link>
                <Link
                  href="/admin/approvals?type=post"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  تأیید پست‌ها
                </Link>
                <Link
                  href="/admin/posts"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  مدیریت پست‌ها
                </Link>
                <Link
                  href="/admin/businesses"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  بررسی کسب‌وکارها
                </Link>
                <Link
                  href="/admin/reports"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  بررسی گزارش‌ها
                </Link>
                <Link
                  href="/admin/categories"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  مدیریت دسته‌بندی‌ها
                </Link>
                <Link
                  href="/admin/cities"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  مدیریت شهرها
                </Link>
                <Link
                  href="/admin/packages"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  بسته‌های فروشگاه
                </Link>
                <Link
                  href="/admin/boosts"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  افزایش بازدید
                </Link>
                <Link
                  href="/admin/home-sections"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  کادرهای صفحه اصلی
                </Link>
                <Link
                  href="/admin/banner-ads"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  بنرهای تبلیغاتی
                </Link>
                <Link
                  href="/admin/ai-models"
                  className="block rounded-xl border border-border px-3 py-2 hover:bg-muted"
                >
                  مدل‌های هوش مصنوعی
                </Link>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </PanelLayout>
  );
}

export default function AdminPage() {
  return (
    <AdminGate>
      <AdminDashboard />
    </AdminGate>
  );
}
