"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, ChevronLeft, Store, Wallet } from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import { apiRequest, type MyBusinessData } from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { formatToman } from "@/lib/utils";

const statusLabel: Record<string, string> = {
  PAID: "پرداخت‌شده",
  PENDING: "در انتظار پرداخت",
  CANCELED: "لغوشده",
};

export default function MyBusinessesPage() {
  const { user, loading } = useCurrentUser();
  const [items, setItems] = useState<MyBusinessData[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    apiRequest<MyBusinessData[]>("/me/businesses")
      .then((data) => {
        if (!cancelled) setItems(data);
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
  }, [user]);

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="user"
      title="عضویت‌های من"
      subtitle="کسب‌وکارهایی که در آن‌ها عضو شده‌اید"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="rounded-2xl bg-muted p-4 text-muted-foreground">
              <Building2 className="size-7" strokeWidth={1.6} />
            </span>
            <p className="text-sm text-muted-foreground">
              هنوز در هیچ کسب‌وکاری عضو نشده‌اید. با لینک عضویت ارسالی از
              کسب‌وکار، عضو شوید.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <Link
              key={item.membership.id}
              href={`/my/businesses/${item.business.id}`}
            >
              <Card className="h-full transition-colors hover:border-brand/50">
                <CardContent className="flex items-center gap-4 p-5">
                  <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground">
                    {item.business.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.business.logoUrl}
                        alt={item.business.name}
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
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{item.business.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.business.city ?? "—"} • عضویت از{" "}
                      {new Date(item.membership.joinedAt).toLocaleDateString(
                        "fa-IR",
                      )}
                    </p>
                    {item.tuitionActive && item.lastPayment ? (
                      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                        <Wallet className="size-3.5 text-brand" />
                        آخرین وضعیت:{" "}
                        <Badge
                          variant={
                            item.lastPayment.status === "PAID"
                              ? "success"
                              : "warning"
                          }
                        >
                          {statusLabel[item.lastPayment.status] ??
                            item.lastPayment.status}
                        </Badge>
                        <span className="text-muted-foreground">
                          {formatToman(item.lastPayment.amount)}
                        </span>
                      </p>
                    ) : null}
                  </div>
                  <ChevronLeft className="size-5 shrink-0 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PanelLayout>
  );
}
