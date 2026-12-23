"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Package, Wallet } from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type ManagementPackageData,
  type ManagementPurchaseResponse,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { formatToman } from "@/lib/utils";
import { useBusinessAccess } from "@/lib/business-access";
import { hasBusinessAccess } from "@/lib/business-permissions";

export default function BusinessPackagesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const access = useBusinessAccess(id);
  const [packages, setPackages] = useState<ManagementPackageData[]>([]);
  const [fetching, setFetching] = useState(true);
  const [activating, setActivating] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invoiceId, setInvoiceId] = useState<string | null>(null);

  async function load() {
    const data = await apiRequest<ManagementPackageData[]>(
      `/businesses/mine/${id}/packages`,
    );
    setPackages(data);
  }

  useEffect(() => {
    if (!user) {
      return;
    }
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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    if (!payment) {
      return;
    }
    if (payment === "success") {
      setNotice("پرداخت با موفقیت انجام شد و بسته فعال شد.");
      void load();
    } else if (payment === "failed") {
      setError("پرداخت ناموفق بود یا لغو شد.");
    }
    window.history.replaceState({}, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function activate(slug: string) {
    setActivating(slug);
    setError("");
    setNotice("");
    setInvoiceId(null);
    try {
      const result = await apiRequest<ManagementPurchaseResponse>(
        `/businesses/mine/${id}/packages/${slug}/purchase`,
        { method: "POST" },
      );
      if (result.mode === "gateway") {
        window.location.assign(result.paymentUrl);
        return;
      }
      setNotice(
        `پرداخت با موفقیت انجام شد. شماره فاکتور: ${result.payment.invoiceNumber}`,
      );
      setInvoiceId(result.payment.id);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setActivating(null);
    }
  }

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  const visiblePackages = packages.filter((pkg) =>
    pkg.slug === "tuition"
      ? hasBusinessAccess(access, "TUITION_MANAGE")
      : hasBusinessAccess(access, "SUBSCRIPTION_MANAGE"),
  );

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="بسته‌های مدیریت کسب‌وکار"
      subtitle="امکانات تخصصی کسب‌وکار خود را فعال کنید"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          <span>{notice}</span>
          {invoiceId ? (
            <Link
              href={`/dashboard/transactions/${invoiceId}`}
              className="font-medium underline"
            >
              مشاهده فاکتور
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {visiblePackages.map((pkg) => (
          <Card key={pkg.id}>
            <CardHeader className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-xl bg-accent p-2 text-accent-foreground">
                  <Package className="size-5" strokeWidth={1.75} />
                </span>
                <div>
                  <CardTitle>{pkg.name}</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {pkg.description}
                  </p>
                </div>
              </div>
              <Badge variant={pkg.active ? "success" : "outline"}>
                {pkg.active ? "فعال" : "غیرفعال"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm">
                {(pkg.features ?? []).map((feature) => (
                  <li key={feature} className="flex items-center gap-2">
                    <Check className="size-4 text-success" />
                    {feature}
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">
                  {pkg.durationDays} روز اعتبار
                </span>
                <span className="text-sm font-bold">
                  {pkg.price > 0 ? formatToman(pkg.price) : "رایگان"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={activating === pkg.slug}
                  onClick={() => void activate(pkg.slug)}
                >
                  {activating === pkg.slug ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : null}
                  {pkg.active ? "تمدید / فعال‌سازی مجدد" : "فعال‌سازی بسته"}
                </Button>
                {pkg.slug === "tuition" && pkg.active ? (
                  <Link href={`/business/${id}/tuition`}>
                    <Button variant="outline">
                      <Wallet className="size-4" />
                      ورود به مدیریت شهریه
                    </Button>
                  </Link>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </PanelLayout>
  );
}
