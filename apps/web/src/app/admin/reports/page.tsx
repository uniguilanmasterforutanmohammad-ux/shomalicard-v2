"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiRequest,
  type AdminBusinessReportData,
  type BusinessReportStatus,
  type Paginated,
} from "@/lib/api";
import { fa } from "@/lib/utils";

const PAGE_SIZE = 20;

const STATUS_LABELS: Record<BusinessReportStatus, string> = {
  OPEN: "باز",
  RESOLVED: "رسیدگی‌شده",
  DISMISSED: "ردشده",
};

const STATUS_VARIANTS: Record<
  BusinessReportStatus,
  "warning" | "success" | "danger"
> = {
  OPEN: "warning",
  RESOLVED: "success",
  DISMISSED: "danger",
};

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function AdminReports() {
  const [reports, setReports] = useState<AdminBusinessReportData[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"" | BusinessReportStatus>("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{
    id: string;
    status: BusinessReportStatus;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (status) params.set("status", status);
      if (search) params.set("search", search);
      const data = await apiRequest<Paginated<AdminBusinessReportData>>(
        `/admin/reports?${params.toString()}`,
      );
      setReports(data.items);
      setTotal(data.total);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function updateStatus(
    report: AdminBusinessReportData,
    nextStatus: BusinessReportStatus,
  ) {
    if (pending) return;
    setPending({ id: report.id, status: nextStatus });
    setError("");
    try {
      const updated = await apiRequest<{
        id: string;
        status: BusinessReportStatus;
        resolvedAt?: string | null;
      }>(`/admin/reports/${report.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setReports((current) =>
        current.map((item) =>
          item.id === report.id
            ? {
                ...item,
                status: updated.status,
                resolvedAt: updated.resolvedAt ?? null,
              }
            : item,
        ),
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setPending(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <PanelLayout
      variant="admin"
      title="گزارش‌ها"
      subtitle="گزارش‌های ثبت‌شده کاربران درباره کسب‌وکارها"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <form
        onSubmit={submitSearch}
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="جستجو در دلیل، توضیحات، کسب‌وکار یا کاربر"
            className="ps-9"
          />
        </div>
        <Select
          value={status}
          onChange={(event) => {
            setPage(1);
            setStatus(event.target.value as "" | BusinessReportStatus);
          }}
          aria-label="وضعیت گزارش"
          className="sm:w-40"
        >
          <option value="">همه وضعیت‌ها</option>
          <option value="OPEN">باز</option>
          <option value="RESOLVED">رسیدگی‌شده</option>
          <option value="DISMISSED">ردشده</option>
        </Select>
        <Button type="submit" loading={loading}>
          جستجو
        </Button>
        {search || status ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSearchInput("");
              setSearch("");
              setStatus("");
              setPage(1);
            }}
          >
            پاک کردن
          </Button>
        ) : null}
      </form>

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-64" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : reports.length === 0 ? (
        <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
          <Flag className="mx-auto mb-2 size-6" strokeWidth={1.75} />
          گزارشی با این مشخصات ثبت نشده است.
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const busy = pending?.id === report.id;
            return (
              <Card key={report.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/businesses/${report.business.id}`}
                      className="text-sm font-semibold hover:text-brand hover:underline"
                    >
                      {report.business.name}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      گزارش‌دهنده:{" "}
                      <Link
                        href={`/admin/users/${report.user.id}`}
                        className="font-medium text-brand hover:underline"
                      >
                        {report.user.fullName}
                      </Link>
                      {report.user.phone ? (
                        <>
                          {" "}
                          · <span dir="ltr">{report.user.phone}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={STATUS_VARIANTS[report.status]}>
                      {STATUS_LABELS[report.status]}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(report.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-muted/50 px-3 py-2">
                  <p className="text-sm font-medium">{report.reason}</p>
                  {report.details ? (
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
                      {report.details}
                    </p>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  {report.status !== "RESOLVED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busy && pending?.status === "RESOLVED"}
                      onClick={() => void updateStatus(report, "RESOLVED")}
                    >
                      <CheckCircle2 className="size-4 text-success" />
                      رسیدگی شد
                    </Button>
                  ) : null}
                  {report.status !== "DISMISSED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busy && pending?.status === "DISMISSED"}
                      onClick={() => void updateStatus(report, "DISMISSED")}
                    >
                      <XCircle className="size-4 text-destructive" />
                      رد گزارش
                    </Button>
                  ) : null}
                  {report.status !== "OPEN" ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={busy && pending?.status === "OPEN"}
                      onClick={() => void updateStatus(report, "OPEN")}
                    >
                      <RotateCcw className="size-4" />
                      بازگشایی
                    </Button>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {fa(total)} گزارش · صفحه {fa(page)} از {fa(totalPages)}
        </span>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <ChevronRight className="size-4" />
            قبلی
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
          >
            بعدی
            <ChevronLeft className="size-4" />
          </Button>
        </div>
      </div>
    </PanelLayout>
  );
}

export default function AdminReportsPage() {
  return (
    <AdminGate>
      <AdminReports />
    </AdminGate>
  );
}
