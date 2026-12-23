"use client";

import { use, useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  UserPlus,
  XCircle,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type BusinessAdminData,
  type BusinessAdminPermission,
  type BusinessAdminsResponse,
} from "@/lib/api";
import {
  BUSINESS_PERMISSION_LABELS,
  BUSINESS_PERMISSION_ORDER,
} from "@/lib/business-permissions";
import { useCurrentUser } from "@/lib/use-session";
import { fa } from "@/lib/utils";

const statusMap: Record<
  BusinessAdminData["status"],
  { label: string; variant: "success" | "warning" | "outline"; icon: typeof CheckCircle2 }
> = {
  ACTIVE: { label: "فعال", variant: "success", icon: CheckCircle2 },
  PENDING: { label: "در انتظار احراز هویت", variant: "warning", icon: Clock },
  REVOKED: { label: "لغوشده", variant: "outline", icon: XCircle },
};

function PermissionChecklist({
  value,
  onChange,
  disabled,
}: {
  value: BusinessAdminPermission[];
  onChange: (next: BusinessAdminPermission[]) => void;
  disabled?: boolean;
}) {
  function toggle(permission: BusinessAdminPermission) {
    onChange(
      value.includes(permission)
        ? value.filter((item) => item !== permission)
        : [...value, permission],
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {BUSINESS_PERMISSION_ORDER.map((permission) => {
        const meta = BUSINESS_PERMISSION_LABELS[permission];
        const checked = value.includes(permission);
        return (
          <label
            key={permission}
            className="flex cursor-pointer items-start gap-2 rounded-xl border border-border px-3 py-2.5 text-sm transition-colors hover:bg-muted/50"
          >
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-[var(--brand)]"
              checked={checked}
              disabled={disabled}
              onChange={() => toggle(permission)}
            />
            <span className="space-y-0.5">
              <span className="block font-medium text-foreground">
                {meta.label}
              </span>
              <span className="block text-xs text-muted-foreground">
                {meta.description}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

export default function BusinessAdminsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [data, setData] = useState<BusinessAdminsResponse | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const [phone, setPhone] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [permissions, setPermissions] = useState<BusinessAdminPermission[]>([
    "POSTS_MANAGE",
  ]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPermissions, setEditPermissions] = useState<
    BusinessAdminPermission[]
  >([]);

  const load = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const result = await apiRequest<BusinessAdminsResponse>(
        `/businesses/mine/${id}/admins`,
      );
      setData(result);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, [id]);

  useEffect(() => {
    if (!user) {
      return;
    }
    void load();
  }, [user, load]);

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    setBusy("invite");
    setError("");
    setNotice("");
    try {
      await apiRequest(`/businesses/mine/${id}/admins`, {
        method: "POST",
        body: JSON.stringify({ phone, nationalId, permissions }),
      });
      setPhone("");
      setNationalId("");
      setPermissions(["POSTS_MANAGE"]);
      setNotice("ادمین جدید ثبت شد. در صورت نیاز به احراز هویت، وضعیت او در انتظار نمایش داده می‌شود.");
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function updateAdmin(
    adminId: string,
    payload: {
      permissions?: BusinessAdminPermission[];
      status?: "ACTIVE" | "REVOKED";
    },
  ) {
    setBusy(adminId);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/businesses/mine/${id}/admins/${adminId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setEditingId(null);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  if (error && !data) {
    return (
      <PanelLayout
        variant="business"
        businessId={id}
        title="ادمین‌ها و دسترسی‌ها"
        userName={user.fullName}
        roleLabel="کسب‌وکار"
      >
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      </PanelLayout>
    );
  }

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="ادمین‌ها و دسترسی‌ها"
      subtitle="دسترسی بخش‌های مختلف کسب‌وکار را به افراد مورد اعتماد بسپارید"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <div className="mb-5 flex items-start gap-2 rounded-xl bg-accent/60 px-3 py-2.5 text-xs leading-6 text-accent-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          ادمین معرفی‌شده باید ابتدا با همان شماره موبایل و کد ملی وارد شود و
          استعلامات و احراز هویت را تکمیل کند. تا زمان تکمیل احراز هویت، دسترسی
          او فعال نمی‌شود.
        </p>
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

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="size-4 text-brand" />
            معرفی ادمین جدید
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={invite} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="admin-phone">شماره موبایل</Label>
                <Input
                  id="admin-phone"
                  inputMode="numeric"
                  placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="admin-national-id">کد ملی</Label>
                <Input
                  id="admin-national-id"
                  inputMode="numeric"
                  placeholder="۰۰۱۲۳۴۵۶۷۸"
                  value={nationalId}
                  onChange={(event) => setNationalId(event.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <Label>دسترسی‌ها</Label>
              <PermissionChecklist
                value={permissions}
                onChange={setPermissions}
                disabled={busy === "invite"}
              />
            </div>
            <Button type="submit" loading={busy === "invite"}>
              <UserPlus className="size-4" />
              ثبت ادمین
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-brand" />
            ادمین‌های این کسب‌وکار
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!data || data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              هنوز ادمینی معرفی نشده است. مالک کسب‌وکار به‌صورت پیش‌فرض به همه
              بخش‌ها دسترسی دارد.
            </p>
          ) : (
            data.items.map((admin) => {
              const status = statusMap[admin.status];
              const StatusIcon = status.icon;
              const isEditing = editingId === admin.id;
              return (
                <div
                  key={admin.id}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {admin.user?.fullName ?? "در انتظار ورود کاربر"}
                        </span>
                        <Badge variant={status.variant} className="gap-1">
                          <StatusIcon className="size-3.5" />
                          {status.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        موبایل: {fa(admin.phone)} · کد ملی: {fa(admin.nationalId)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {admin.status === "PENDING" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busy === admin.id}
                          onClick={() =>
                            updateAdmin(admin.id, { status: "ACTIVE" })
                          }
                        >
                          فعال‌سازی
                        </Button>
                      ) : null}
                      {admin.status !== "REVOKED" ? (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditingId(isEditing ? null : admin.id);
                              setEditPermissions(admin.permissions);
                            }}
                          >
                            ویرایش دسترسی‌ها
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            loading={busy === admin.id}
                            onClick={() =>
                              updateAdmin(admin.id, { status: "REVOKED" })
                            }
                          >
                            لغو دسترسی
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="mt-4 space-y-3 border-t border-border pt-4">
                      <PermissionChecklist
                        value={editPermissions}
                        onChange={setEditPermissions}
                        disabled={busy === admin.id}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          loading={busy === admin.id}
                          disabled={editPermissions.length === 0}
                          onClick={() =>
                            updateAdmin(admin.id, {
                              permissions: editPermissions,
                            })
                          }
                        >
                          ذخیره تغییرات
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                        >
                          انصراف
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {admin.permissions.map((permission) => (
                        <Badge key={permission} variant="outline">
                          {BUSINESS_PERMISSION_LABELS[permission].label}
                        </Badge>
                      ))}
                      {admin.permissions.length === 0 ? (
                        <span className="text-xs text-muted-foreground">
                          بدون دسترسی
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </PanelLayout>
  );
}
