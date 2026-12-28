"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  FileText,
  Flag,
  Inbox,
  Megaphone,
  MessageSquare,
  Store,
  X,
  type LucideIcon,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { BannerPreview } from "@/components/business/banner-ad-card";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { StarRating } from "@/components/ui/star-rating";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  apiRequest,
  type AdminApprovalsResponse,
  type ApprovalAction,
  type ApprovalBannerItem,
  type ApprovalBusinessItem,
  type ApprovalCounts,
  type ApprovalItem,
  type ApprovalPostItem,
  type ApprovalReportItem,
  type ApprovalReviewItem,
  type ApprovalType,
} from "@/lib/api";
import { socialLinkList } from "@/lib/social";
import { cn, fa, formatToman } from "@/lib/utils";

const PAGE_SIZE = 20;

const TYPE_TABS: Array<{
  value: "" | ApprovalType;
  label: string;
  countKey: keyof ApprovalCounts;
}> = [
  { value: "", label: "همه", countKey: "all" },
  { value: "business", label: "کسب‌وکارها", countKey: "business" },
  { value: "report", label: "گزارش‌ها", countKey: "report" },
  { value: "banner", label: "بنرهای تبلیغاتی", countKey: "banner" },
  { value: "review", label: "نظرات", countKey: "review" },
  { value: "post", label: "پست‌ها", countKey: "post" },
];

const TYPE_META: Record<
  ApprovalType,
  {
    label: string;
    icon: LucideIcon;
    variant: "brand" | "danger" | "warning" | "success";
  }
> = {
  business: { label: "کسب‌وکار", icon: Store, variant: "brand" },
  report: { label: "گزارش", icon: Flag, variant: "danger" },
  banner: { label: "بنر تبلیغاتی", icon: Megaphone, variant: "warning" },
  review: { label: "نظر", icon: MessageSquare, variant: "success" },
  post: { label: "پست", icon: FileText, variant: "brand" },
};

const APPROVE_LABEL: Record<ApprovalType, string> = {
  business: "تأیید و انتشار",
  report: "رسیدگی شد",
  banner: "تأیید و فعال‌سازی",
  review: "تأیید نظر",
  post: "تأیید پست",
};

const REJECT_LABEL: Record<ApprovalType, string> = {
  business: "رد کسب‌وکار",
  report: "رد گزارش",
  banner: "رد بنر",
  review: "رد نظر",
  post: "رد پست",
};

const EMPTY_COUNTS: ApprovalCounts = {
  all: 0,
  business: 0,
  report: 0,
  banner: 0,
  review: 0,
  post: 0,
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function itemTitle(item: ApprovalItem): string {
  switch (item.type) {
    case "business":
      return item.name;
    case "report":
      return item.business.name;
    case "banner":
      return item.title;
    case "review":
      return item.business.name;
    case "post":
      return item.business.name;
  }
}

function itemSubtitle(item: ApprovalItem): string {
  switch (item.type) {
    case "business":
      return item.managerName || "—";
    case "report":
      return `گزارش‌دهنده: ${item.user.fullName}`;
    case "banner":
      return `سفارش‌دهنده: ${item.user.fullName}`;
    case "review":
      return `نویسنده: ${item.user.fullName}`;
    case "post":
      return `نویسنده: ${item.createdBy.fullName}`;
  }
}

function itemSummary(item: ApprovalItem): string {
  switch (item.type) {
    case "business":
      return (
        [item.city?.name, item.category?.name].filter(Boolean).join(" · ") ||
        "—"
      );
    case "report":
      return item.reason;
    case "banner":
      return (
        [item.business.name, item.topic].filter(Boolean).join(" · ") ||
        item.business.name
      );
    case "review":
      return `${fa(item.rating)} از ۵`;
    case "post":
      return item.content;
  }
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-2 last:border-0">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <span className="min-w-0 text-start text-sm">{children}</span>
    </div>
  );
}

function BusinessIdentity({
  name,
  logoUrl,
  hint,
}: {
  name: string;
  logoUrl?: string | null;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border p-3">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt=""
          width={48}
          height={48}
          loading="lazy"
          decoding="async"
          className="size-12 shrink-0 rounded-xl border border-border object-cover"
        />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Store className="size-5" strokeWidth={1.5} />
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{name}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

function BusinessDetail({ item }: { item: ApprovalBusinessItem }) {
  const links = socialLinkList(item.socialLinks);
  return (
    <div className="space-y-4">
      {item.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.coverUrl}
          alt=""
          width={800}
          height={144}
          loading="lazy"
          decoding="async"
          className="h-36 w-full rounded-xl border border-border object-cover"
        />
      ) : null}
      <BusinessIdentity
        name={item.name}
        logoUrl={item.logoUrl}
        hint={item.managerName || undefined}
      />
      {item.description ? (
        <p className="whitespace-pre-wrap rounded-xl bg-muted/50 px-3 py-2 text-sm leading-6">
          {item.description}
        </p>
      ) : null}
      <div>
        <DetailRow label="شهر">{item.city?.name || "—"}</DetailRow>
        <DetailRow label="دسته‌بندی">{item.category?.name || "—"}</DetailRow>
        <DetailRow label="تلفن">
          <span dir="ltr">{item.phone || "—"}</span>
        </DetailRow>
        {item.phones && item.phones.length > 1 ? (
          <DetailRow label="شماره‌های دیگر">
            <span dir="ltr">{item.phones.join("، ")}</span>
          </DetailRow>
        ) : null}
        <DetailRow label="آدرس">{item.address || "—"}</DetailRow>
        <DetailRow label="مالک">{item.owner?.fullName || "—"}</DetailRow>
        <DetailRow label="تاریخ ثبت">
          {formatDate(item.createdAt)}
        </DetailRow>
      </div>
      {links.length > 0 ? (
        <div className="space-y-1 rounded-xl border border-border p-3">
          <p className="mb-1 text-xs text-muted-foreground">
            شبکه‌های اجتماعی
          </p>
          {links.map((link) => (
            <a
              key={link.key}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between gap-2 text-sm text-brand hover:underline"
            >
              <span>{link.label}</span>
              <ExternalLink className="size-3.5 shrink-0" />
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ReportDetail({ item }: { item: ApprovalReportItem }) {
  return (
    <div className="space-y-4">
      <BusinessIdentity
        name={item.business.name}
        logoUrl={item.business.logoUrl}
        hint="کسب‌وکار گزارش‌شده"
      />
      <div className="rounded-xl bg-muted/50 px-3 py-2">
        <p className="text-sm font-medium">{item.reason}</p>
        {item.details ? (
          <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
            {item.details}
          </p>
        ) : null}
      </div>
      <div>
        <DetailRow label="گزارش‌دهنده">{item.user.fullName}</DetailRow>
        <DetailRow label="تلفن">
          <span dir="ltr">{item.user.phone || "—"}</span>
        </DetailRow>
        <DetailRow label="تاریخ ثبت">
          {formatDate(item.createdAt)}
        </DetailRow>
      </div>
    </div>
  );
}

function BannerDetail({ item }: { item: ApprovalBannerItem }) {
  return (
    <div className="space-y-4">
      <BannerPreview
        html={item.html}
        title={item.title}
        className="mx-auto w-full max-w-xs"
      />
      <div>
        <DetailRow label="کسب‌وکار">{item.business.name}</DetailRow>
        <DetailRow label="سفارش‌دهنده">{item.user.fullName}</DetailRow>
        <DetailRow label="موضوع">{item.topic || "—"}</DetailRow>
        <DetailRow label="شعار">{item.slogan || "—"}</DetailRow>
        <DetailRow label="متن دکمه">{item.ctaLabel || "—"}</DetailRow>
        <DetailRow label="لینک مقصد">
          {item.targetUrl ? (
            <a
              href={item.targetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1 text-brand hover:underline"
              dir="ltr"
            >
              <span className="truncate">{item.targetUrl}</span>
              <ExternalLink className="size-3.5 shrink-0" />
            </a>
          ) : (
            "—"
          )}
        </DetailRow>
        <DetailRow label="مدت نمایش">{fa(item.durationDays)} روز</DetailRow>
        <DetailRow label="مبلغ">{formatToman(item.price)}</DetailRow>
        <DetailRow label="تاریخ ثبت">
          {formatDate(item.createdAt)}
        </DetailRow>
      </div>
    </div>
  );
}

function ReviewDetail({ item }: { item: ApprovalReviewItem }) {
  return (
    <div className="space-y-4">
      <BusinessIdentity
        name={item.business.name}
        logoUrl={item.business.logoUrl}
        hint="کسب‌وکار"
      />
      <div className="rounded-xl bg-muted/50 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">{item.user.fullName}</span>
          <StarRating value={item.rating} showValue />
        </div>
        {item.comment ? (
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
            {item.comment}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">بدون متن نظر</p>
        )}
      </div>
      <div>
        <DetailRow label="تاریخ ثبت">
          {formatDate(item.createdAt)}
        </DetailRow>
      </div>
    </div>
  );
}

function PostDetail({ item }: { item: ApprovalPostItem }) {
  return (
    <div className="space-y-4">
      <BusinessIdentity
        name={item.business.name}
        logoUrl={item.business.logoUrl}
        hint="کسب‌وکار"
      />
      <div className="rounded-xl bg-muted/50 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">{item.createdBy.fullName}</span>
          <span className="text-xs text-muted-foreground">
            {formatDate(item.createdAt)}
          </span>
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
          {item.content}
        </p>
      </div>
      {item.images.length > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          {item.images.map((image) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={image}
              src={image}
              alt=""
              width={400}
              height={400}
              loading="lazy"
              decoding="async"
              className="aspect-square w-full rounded-xl border border-border object-cover"
            />
          ))}
        </div>
      ) : null}
      <div>
        <DetailRow label="تلفن نویسنده">
          <span dir="ltr">{item.createdBy.phone || "—"}</span>
        </DetailRow>
        <DetailRow label="تاریخ ثبت">
          {formatDate(item.createdAt)}
        </DetailRow>
      </div>
    </div>
  );
}

function AdminApprovals() {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [counts, setCounts] = useState<ApprovalCounts>(EMPTY_COUNTS);
  const [total, setTotal] = useState(0);
  const [type, setType] = useState<"" | ApprovalType>("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<ApprovalItem | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<ApprovalAction | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (type) params.set("type", type);
      const data = await apiRequest<AdminApprovalsResponse>(
        `/admin/approvals?${params.toString()}`,
      );
      setItems(data.items);
      setCounts(data.counts);
      setTotal(data.total);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page, type]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("type");
    if (requested && TYPE_TABS.some((tab) => tab.value === requested)) {
      setType(requested as ApprovalType);
    }
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!selected) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
    }
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", handleKey);
    };
  }, [selected]);

  function openItem(item: ApprovalItem) {
    setReason("");
    setActionError("");
    setSelected(item);
  }

  async function decide(action: ApprovalAction) {
    if (!selected || busy) return;
    setBusy(action);
    setActionError("");
    try {
      await apiRequest(`/admin/approvals/${selected.type}/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          action,
          ...(action === "reject" && reason.trim()
            ? { reason: reason.trim() }
            : {}),
        }),
      });
      setSelected(null);
      setReason("");
      setNotice(
        action === "approve" ? "مورد با موفقیت تأیید شد." : "مورد رد شد.",
      );
      if (items.length <= 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await load();
      }
    } catch (caught) {
      setActionError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const selectedMeta = selected ? TYPE_META[selected.type] : null;
  const SelectedIcon = selectedMeta?.icon;

  return (
    <PanelLayout
      variant="admin"
      title="تأییدها"
      subtitle="همهٔ موارد در انتظار تأیید ادمین در یک صف"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-4 flex flex-wrap gap-1 rounded-xl bg-muted p-1">
        {TYPE_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => {
              setType(tab.value);
              setPage(1);
              const params = new URLSearchParams(window.location.search);
              if (tab.value) {
                params.set("type", tab.value);
              } else {
                params.delete("type");
              }
              const query = params.toString();
              window.history.replaceState(
                {},
                "",
                `${window.location.pathname}${query ? `?${query}` : ""}`,
              );
            }}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              type === tab.value
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            <span
              className={cn(
                "rounded-full px-1.5 text-[11px] tabular-nums",
                type === tab.value
                  ? "bg-accent text-accent-foreground"
                  : "bg-card text-muted-foreground",
              )}
            >
              {fa(counts[tab.countKey])}
            </span>
          </button>
        ))}
      </div>

      {notice ? (
        <p className="mb-4 rounded-xl bg-success/15 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="px-4 py-12 text-center text-sm text-muted-foreground">
          <Inbox className="mx-auto mb-2 size-6" strokeWidth={1.5} />
          {type
            ? "موردی در این دسته در انتظار تأیید نیست."
            : "موردی در انتظار تأیید نیست."}
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>نوع</TableHead>
              <TableHead>مورد</TableHead>
              <TableHead>خلاصه</TableHead>
              <TableHead>تاریخ ثبت</TableHead>
              <TableHead className="w-20">
                <span className="sr-only">عملیات</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const meta = TYPE_META[item.type];
              const Icon = meta.icon;
              return (
                <TableRow
                  key={`${item.type}-${item.id}`}
                  className="cursor-pointer"
                  onClick={() => openItem(item)}
                >
                  <TableCell data-label="نوع">
                    <Badge variant={meta.variant}>
                      <Icon className="size-3.5" strokeWidth={1.75} />
                      {meta.label}
                    </Badge>
                  </TableCell>
                  <TableCell data-label="مورد">
                    <p className="font-medium">{itemTitle(item)}</p>
                    <p className="text-xs text-muted-foreground">
                      {itemSubtitle(item)}
                    </p>
                  </TableCell>
                  <TableCell
                    data-label="خلاصه"
                    className="max-w-[16rem] truncate text-muted-foreground"
                  >
                    {itemSummary(item)}
                  </TableCell>
                  <TableCell
                    data-label="تاریخ ثبت"
                    className="whitespace-nowrap text-xs text-muted-foreground"
                  >
                    {formatDate(item.createdAt)}
                  </TableCell>
                  <TableCell data-label="">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={(event) => {
                        event.stopPropagation();
                        openItem(item);
                      }}
                    >
                      بررسی
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onPageChange={setPage}
        disabled={loading}
      />

      {selected && selectedMeta && SelectedIcon ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="approval-dialog-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-xl sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <Badge variant={selectedMeta.variant}>
                  <SelectedIcon className="size-3.5" strokeWidth={1.75} />
                  {selectedMeta.label}
                </Badge>
                <h2
                  id="approval-dialog-title"
                  className="mt-1.5 truncate text-base font-semibold"
                >
                  {itemTitle(selected)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="بستن"
                className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {selected.type === "business" ? (
                <BusinessDetail item={selected} />
              ) : null}
              {selected.type === "report" ? (
                <ReportDetail item={selected} />
              ) : null}
              {selected.type === "banner" ? (
                <BannerDetail item={selected} />
              ) : null}
              {selected.type === "review" ? (
                <ReviewDetail item={selected} />
              ) : null}
              {selected.type === "post" ? (
                <PostDetail item={selected} />
              ) : null}
            </div>

            <div className="border-t border-border px-4 py-3 sm:px-5">
              {actionError ? (
                <p className="mb-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {actionError}
                </p>
              ) : null}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {selected.type !== "report" ? (
                  <Input
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="دلیل رد (اختیاری)"
                    aria-label="دلیل رد"
                    className="sm:flex-1"
                  />
                ) : null}
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="outline"
                    loading={busy === "reject"}
                    disabled={busy !== null}
                    onClick={() => void decide("reject")}
                    className="flex-1 sm:flex-none"
                  >
                    <X className="size-4" />
                    {REJECT_LABEL[selected.type]}
                  </Button>
                  <Button
                    loading={busy === "approve"}
                    disabled={busy !== null}
                    onClick={() => void decide("approve")}
                    className="flex-1 sm:flex-none"
                  >
                    <Check className="size-4" />
                    {APPROVE_LABEL[selected.type]}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </PanelLayout>
  );
}

export default function AdminApprovalsPage() {
  return (
    <AdminGate>
      <AdminApprovals />
    </AdminGate>
  );
}
