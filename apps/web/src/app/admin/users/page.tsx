"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input } from "@/components/ui/input";
import { apiRequest, type Paginated } from "@/lib/api";
import { fa } from "@/lib/utils";

interface AdminUser {
  id: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  role: string;
  status: string;
  createdAt: string;
}

const roleLabels: Record<string, string> = {
  USER: "کاربر",
  BUSINESS: "کسب‌وکار",
  ADMIN: "ادمین",
};

const statusLabels: Record<string, string> = {
  PENDING: "در انتظار",
  ACTIVE: "فعال",
  SUSPENDED: "مسدود",
};

const statusVariant: Record<string, "success" | "warning" | "danger"> = {
  ACTIVE: "success",
  PENDING: "warning",
  SUSPENDED: "danger",
};

const PAGE_SIZE = 20;

function AdminUsers() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (search) {
        params.set("search", search);
      }
      const data = await apiRequest<Paginated<AdminUser>>(
        `/admin/users?${params.toString()}`,
      );
      setUsers(data.items);
      setTotal(data.total);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    void load();
  }, [load]);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function openUser(id: string) {
    router.push(`/admin/users/${id}`);
  }

  async function removeUser() {
    if (!deleteTarget || deleting) {
      return;
    }
    setDeleting(true);
    setError("");
    try {
      await apiRequest(`/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      if (users.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await load();
      }
    } catch (caught) {
      setError((caught as Error).message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <PanelLayout
      variant="admin"
      title="کاربران"
      subtitle="مدیریت کاربران و کسب‌وکارها"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <form
        onSubmit={submitSearch}
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="جستجو با نام، ایمیل یا شماره موبایل"
            className="ps-9"
          />
        </div>
        <Button type="submit">جستجو</Button>
        {search ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSearchInput("");
              setSearch("");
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
        <div className="flex justify-center py-10 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : users.length === 0 ? (
        <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
          کاربری ثبت نشده است.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="responsive-table">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">نام</th>
                  <th className="px-4 py-3 text-start font-medium">موبایل</th>
                  <th className="px-4 py-3 text-start font-medium">نقش</th>
                  <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user.id}
                    role="link"
                    tabIndex={0}
                    onClick={() => openUser(user.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openUser(user.id);
                      }
                    }}
                    className="cursor-pointer border-b border-border last:border-0 hover:bg-muted/40 focus:bg-muted/40 focus:outline-none"
                  >
                    <td data-label="نام" className="px-4 py-3 font-medium">
                      {user.fullName}
                    </td>
                    <td
                      data-label="موبایل"
                      className="px-4 py-3 text-muted-foreground"
                      dir="ltr"
                    >
                      {user.phone || user.email || "—"}
                    </td>
                    <td
                      data-label="نقش"
                      className="px-4 py-3 text-muted-foreground"
                    >
                      {roleLabels[user.role] ?? user.role}
                    </td>
                    <td data-label="وضعیت" className="px-4 py-3">
                      <Badge variant={statusVariant[user.status] ?? "warning"}>
                        {statusLabels[user.status] ?? user.status}
                      </Badge>
                    </td>
                    <td
                      data-label=""
                      className="px-4 py-3 text-muted-foreground"
                    >
                      <div className="flex items-center justify-end gap-1">
                        {user.role !== "ADMIN" ? (
                          <button
                            type="button"
                            aria-label={`حذف ${user.fullName}`}
                            title="حذف کاربر"
                            onClick={(event) => {
                              event.stopPropagation();
                              setDeleteTarget(user);
                            }}
                            className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        ) : null}
                        <ChevronLeft className="size-4" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {fa(total)} کاربر · صفحه {fa(page)} از {fa(totalPages)}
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
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={deleting}
        title="حذف کاربر"
        description={
          deleteTarget
            ? `با حذف «${deleteTarget.fullName}»، تمامی اطلاعات مرتبط با این کاربر (کسب‌وکارها، آگهی‌ها، استعلام‌ها، پیام‌ها و...) برای همیشه حذف می‌شود. این عملیات قابل بازگشت نیست.`
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void removeUser()}
      />
    </PanelLayout>
  );
}

export default function AdminUsersPage() {
  return (
    <AdminGate>
      <AdminUsers />
    </AdminGate>
  );
}
