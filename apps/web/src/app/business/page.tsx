"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CreditCard,
  ExternalLink,
  Link2,
  LayoutDashboard,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { apiRequest, type BusinessCardData } from "@/lib/api";
import { hasBusinessAccess } from "@/lib/business-permissions";
import { useCurrentUser } from "@/lib/use-session";

const statusMap: Record<
  BusinessCardData["status"],
  { label: string; variant: "success" | "warning" | "danger" | "outline" }
> = {
  ACTIVE: { label: "تأییدشده", variant: "success" },
  PENDING: { label: "در انتظار تأیید", variant: "warning" },
  REJECTED: { label: "ردشده", variant: "danger" },
  SUSPENDED: { label: "غیرفعال", variant: "outline" },
};

export default function MyBusinessesPage() {
  const { user, loading } = useCurrentUser();
  const [businesses, setBusinesses] = useState<BusinessCardData[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BusinessCardData | null>(null);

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
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError((caught as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFetching(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function remove() {
    if (!deleteTarget) {
      return;
    }
    const id = deleteTarget.id;
    setDeleting(id);
    setError("");
    try {
      await apiRequest(`/businesses/mine/${id}`, { method: "DELETE" });
      setBusinesses((current) => current.filter((item) => item.id !== id));
      setDeleteTarget(null);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setDeleting(null);
    }
  }

  if (loading || !user) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="business"
      title="پنل کسب‌وکار"
      subtitle="کسب‌وکار خود را انتخاب کنید یا کسب‌وکار جدیدی بسازید"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          می‌توانید چندین کسب‌وکار بسازید؛ هر کدام جداگانه تأیید می‌شود.
        </p>
        <Link href="/business/new">
          <Button>
            <Plus className="size-4" />
            کسب‌وکار جدید
          </Button>
        </Link>
      </div>

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {fetching ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : businesses.length === 0 ? (
        <Card className="px-6 py-14 text-center">
          <Building2 className="mx-auto mb-3 size-10 text-muted-foreground" strokeWidth={1.4} />
          <p className="text-sm text-muted-foreground">
            هنوز کسب‌وکاری نساخته‌اید.
          </p>
          <Link href="/business/new" className="mt-4 inline-block">
            <Button>ساخت اولین کسب‌وکار</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {businesses.map((business) => {
            const status = statusMap[business.status];
            const isDelegated = business.access && !business.access.isOwner;
            const canEdit = hasBusinessAccess(business.access, "BUSINESS_EDIT");
            return (
              <Card key={business.id} className="overflow-hidden">
                <div className="relative h-28 bg-muted">
                  {business.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={business.coverUrl}
                      alt={business.name}
                      width={400}
                      height={112}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  ) : null}
                  <Badge
                    variant={status.variant}
                    className="absolute top-2 right-2"
                  >
                    {status.label}
                  </Badge>
                  {isDelegated ? (
                    <Badge variant="brand" className="absolute top-2 left-2">
                      دسترسی ادمین
                    </Badge>
                  ) : null}
                </div>
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground">
                      {business.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={business.logoUrl}
                          alt={business.name}
                          width={44}
                          height={44}
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover"
                        />
                      ) : (
                        <Building2 className="size-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">{business.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {business.managerName ? `به مدیریت ${business.managerName}` : ""}
                        {business.city ? ` · ${business.city.name}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link href={`/business/${business.id}`}>
                      <Button size="sm">
                        <LayoutDashboard className="size-4" />
                        ورود به پنل
                      </Button>
                    </Link>
                    {canEdit ? (
                      <Link href={`/business/${business.id}/edit`}>
                        <Button size="sm" variant="secondary">
                          <Pencil className="size-4" />
                          ویرایش
                        </Button>
                      </Link>
                    ) : null}
                    {business.status === "ACTIVE" ? (
                      <>
                        <Link
                          href={`/businesses/${business.publicCode ?? business.slug}`}
                          target="_blank"
                        >
                          <Button size="sm" variant="outline">
                            <ExternalLink className="size-4" />
                            صفحه
                          </Button>
                        </Link>
                        <Link
                          href={`/businesses/${business.publicCode ?? business.slug}/card`}
                          target="_blank"
                        >
                          <Button size="sm" variant="outline">
                            <CreditCard className="size-4" />
                            کارت ویزیت
                          </Button>
                        </Link>
                        <Link
                          href={`/businesses/${business.publicCode ?? business.slug}/links`}
                          target="_blank"
                        >
                          <Button size="sm" variant="outline">
                            <Link2 className="size-4" />
                            بیولینک
                          </Button>
                        </Link>
                      </>
                    ) : null}
                    {!isDelegated ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={deleting === business.id}
                        onClick={() => setDeleteTarget(business)}
                      >
                        {deleting === business.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Trash2 className="size-4 text-destructive" />
                        )}
                        حذف
                      </Button>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={deleting !== null}
        title="تایید حذف کسب‌وکار"
        description={
          deleteTarget
            ? `کسب‌وکار «${deleteTarget.name}» حذف شود؟ این عملیات قابل بازگشت نیست.`
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </PanelLayout>
  );
}
