"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Clock,
  Plus,
  ShieldAlert,
  Store,
  User,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { UserActivity } from "@/components/dashboard/user-activity";
import { useVerificationStatus } from "@/components/inquiries/verification-gate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import { StatCard } from "@/components/ui/stat-card";
import { apiRequest, type BusinessCardData } from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { fa } from "@/lib/utils";

const statusMap: Record<
  BusinessCardData["status"],
  { label: string; variant: "success" | "warning" | "danger" | "outline" }
> = {
  ACTIVE: { label: "تأییدشده", variant: "success" },
  PENDING: { label: "در انتظار تأیید", variant: "warning" },
  REJECTED: { label: "ردشده", variant: "danger" },
  SUSPENDED: { label: "غیرفعال", variant: "outline" },
};

export default function DashboardPage() {
  const { user, loading } = useCurrentUser();
  const verification = useVerificationStatus();
  const [businesses, setBusinesses] = useState<BusinessCardData[]>([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!user) {
      return;
    }
    let cancelled = false;
    apiRequest<BusinessCardData[]>("/businesses/mine")
      .then((data) => {
        if (!cancelled) {
          setBusinesses(data);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setFetching(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading || !user) {
    return <PageLoader />;
  }

  const active = businesses.filter((item) => item.status === "ACTIVE").length;
  const pending = businesses.filter((item) => item.status === "PENDING").length;

  return (
    <PanelLayout
      variant="user"
      title="پنل کاربری"
      subtitle="کسب‌وکارها و فعالیت‌های حساب شما"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      {!verification.loading && !verification.verified ? (
        <Card className="mb-4 border-warning/40 bg-warning/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              <ShieldAlert className="size-5 text-warning" />
              <span>لطفاً ابتدا احراز هویت را تکمیل نمایید.</span>
            </div>
            <Link href="/dashboard/inquiries">
              <Button size="sm">رفتن به استعلامی‌های من</Button>
            </Link>
          </div>
        </Card>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6 lg:order-last">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="کسب‌وکارها"
              value={fa(businesses.length)}
              icon={Building2}
            />
            <StatCard
              label="تأییدشده"
              value={fa(active)}
              icon={CheckCircle2}
              tone="success"
            />
            <StatCard
              label="در انتظار تأیید"
              value={fa(pending)}
              icon={Clock}
              tone="warning"
            />
            <StatCard label="نوع حساب" value="کاربر" icon={User} tone="brand" />
          </div>

          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>کسب‌وکارهای من</CardTitle>
              {businesses.length > 0 ? (
                <span className="text-xs text-muted-foreground">
                  {fa(businesses.length)} کسب‌وکار
                </span>
              ) : null}
            </CardHeader>
            <CardContent>
              {fetching ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  در حال بارگذاری...
                </p>
              ) : businesses.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <span className="rounded-2xl bg-muted p-4 text-muted-foreground">
                    <Building2 className="size-7" strokeWidth={1.6} />
                  </span>
                  <p className="text-sm text-muted-foreground">
                    هنوز کسب‌وکاری نساخته‌اید.
                  </p>
                  <Link href="/business/new">
                    <Button>
                      <Plus className="size-4" />
                      ساخت کسب‌وکار
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {businesses.map((business) => {
                    const status = statusMap[business.status];
                    return (
                      <div
                        key={business.id}
                        className="overflow-hidden rounded-xl border border-border"
                      >
                        <div className="relative h-24 bg-muted">
                          {business.coverUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={business.coverUrl}
                              alt={business.name}
                              className="size-full object-cover"
                            />
                          ) : null}
                          <Badge
                            variant={status.variant}
                            className="absolute top-2 right-2"
                          >
                            {status.label}
                          </Badge>
                        </div>
                        <div className="p-4">
                          <div className="flex items-start gap-3">
                            <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground">
                              {business.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={business.logoUrl}
                                  alt={business.name}
                                  className="size-full object-cover"
                                />
                              ) : (
                                <Building2 className="size-5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold">
                                {business.name}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {business.managerName
                                  ? `به مدیریت ${business.managerName}`
                                  : "—"}
                                {business.city ? ` · ${business.city.name}` : ""}
                              </p>
                            </div>
                          </div>
                          <Link
                            href={`/business/${business.id}`}
                            className="mt-4 block"
                          >
                            <Button size="sm" className="w-full">
                              <Store className="size-4" />
                              ورود به پنل کسب‌وکار
                            </Button>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Link href="/dashboard/profile">
              <Card className="h-full transition-colors hover:border-brand/50">
                <CardContent className="flex items-center gap-3 p-5">
                  <span className="rounded-xl bg-accent p-2.5 text-accent-foreground">
                    <User className="size-5" strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="font-semibold">ویرایش پروفایل</p>
                    <p className="text-xs text-muted-foreground">
                      اطلاعات شخصی و راه‌های ارتباطی
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
            <Link href="/businesses">
              <Card className="h-full transition-colors hover:border-brand/50">
                <CardContent className="flex items-center gap-3 p-5">
                  <span className="rounded-xl bg-accent p-2.5 text-accent-foreground">
                    <Building2 className="size-5" strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="font-semibold">کسب‌وکارهای سایت</p>
                    <p className="text-xs text-muted-foreground">
                      مشاهده فهرست عمومی کسب‌وکارها
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>
        </div>
        <aside className="min-w-0 lg:order-first">
          <UserActivity currentUserId={user.id} />
        </aside>
      </div>
    </PanelLayout>
  );
}
