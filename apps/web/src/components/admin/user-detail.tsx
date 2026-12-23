"use client";

import { type ReactNode, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Ban,
  CheckCircle2,
  CreditCard,
  Loader2,
  Phone,
  ShieldCheck,
  Trash2,
  Wallet as WalletIcon,
} from "lucide-react";
import { NotificationCard } from "@/components/notifications/notification-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Pagination } from "@/components/ui/pagination";
import { WalletTransactionsTable } from "@/components/wallet/wallet-transactions-table";
import {
  apiRequest,
  type WalletData,
  type WalletTransactionData,
} from "@/lib/api";
import { fa, formatToman } from "@/lib/utils";

interface PackageSubscriptionInfo {
  id: string;
  status: string;
  startedAt: string;
  expiresAt: string | null;
  package: { id: string; name: string; slug: string; price: number };
}

export interface UserDetailData {
  user: {
    id: string;
    fullName: string;
    firstName: string | null;
    lastName: string | null;
    nationalId: string | null;
    birthDate: string | null;
    identityVerifiedAt: string | null;
    licenseVerifiedAt: string | null;
    licenseTrackingCode: string | null;
    email: string | null;
    phone: string | null;
    avatarUrl: string | null;
    role: string;
    status: string;
    lastLoginAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  counts: {
    businesses: number;
    memberships: number;
    sentMessages: number;
    receivedMessages: number;
    inquiryOrders: number;
    inquiryRequests: number;
    verifiedContacts: number;
    verifiedBankAccounts: number;
    phones: number;
    notifications: number;
    outboundMessages: number;
    reports: number;
    posts: number;
    reviewedPosts: number;
    postComments: number;
    postLikes: number;
    postShares: number;
    postBookmarks: number;
    follows: number;
    delegatedAdmins: number;
    invitedBusinessAdmins: number;
  };
  businesses: Array<{
    id: string;
    slug: string;
    name: string;
    managerName: string | null;
    status: string;
    isVerified: boolean;
    createdAt: string;
    category: { name: string; slug: string } | null;
    city: { name: string; slug: string } | null;
    packageSubscriptions: PackageSubscriptionInfo[];
  }>;
  memberships: Array<{
    id: string;
    status: string;
    joinedAt: string;
    business: {
      id: string;
      name: string;
      slug: string;
      packageSubscriptions: PackageSubscriptionInfo[];
    };
  }>;
  storeSubscriptions: Array<{
    id: string;
    status: string;
    startedAt: string;
    expiresAt: string | null;
    business: { id: string; name: string; slug: string } | null;
    package: {
      id: string;
      name: string;
      slug: string;
      price: number;
      durationDays: number;
    };
  }>;
  payments: Array<{
    id: string;
    kind: string;
    packageName: string;
    packageSlug: string;
    amount: number;
    status: string;
    invoiceNumber: string;
    reference: string;
    paidAt: string | null;
    createdAt: string;
    business: { id: string; name: string } | null;
  }>;
  messages: {
    sent: Array<{
      id: string;
      body: string;
      createdAt: string;
      readAt: string | null;
      receiver: { id: string; fullName: string; phone: string | null };
    }>;
    received: Array<{
      id: string;
      body: string;
      createdAt: string;
      readAt: string | null;
      sender: { id: string; fullName: string; phone: string | null };
    }>;
  };
  verifiedContacts: Array<{
    id: string;
    phone: string;
    nationalId: string;
    verifiedAt: string;
  }>;
  verifiedBankAccounts: Array<{
    id: string;
    cardNumber: string;
    iban: string | null;
    bankName: string | null;
    accountHolder: string | null;
    nationalId: string;
    verifiedAt: string;
  }>;
  phones: Array<{
    id: string;
    phone: string;
    isPrimary: boolean;
    createdAt: string;
  }>;
  inquiryOrders: Array<{
    id: string;
    amount: number;
    status: string;
    gateway: string;
    reference: string;
    invoiceNumber: string;
    paidAt: string | null;
    createdAt: string;
    requests: Array<{
      id: string;
      type: string;
      serviceSlug: string;
      status: string;
      price: number;
      input: Record<string, unknown>;
      message: string | null;
      executedAt: string | null;
    }>;
  }>;
  inquiryRequests: Array<{
    id: string;
    type: string;
    serviceSlug: string;
    status: string;
    price: number;
    nationalId: string | null;
    input: Record<string, unknown>;
    message: string | null;
    errorCode: string | null;
    executedAt: string | null;
    createdAt: string;
  }>;
  notifications: Array<{
    id: string;
    eventKey: string | null;
    title: string;
    body: string;
    readAt: string | null;
    archivedAt: string | null;
    createdAt: string;
  }>;
  outboundMessages: Array<{
    id: string;
    channel: "SMS" | "EMAIL";
    eventKey: string | null;
    recipient: string;
    subject: string | null;
    body: string;
    status: string;
    price: number;
    billingStatus: string;
    invoiceNumber: string | null;
    error: string | null;
    createdAt: string;
  }>;
  wallet: WalletData | null;
  walletTransactions: WalletTransactionData[];
  reports: Array<{
    id: string;
    reason: string;
    details: string | null;
    status: string;
    createdAt: string;
    resolvedAt: string | null;
    business: {
      id: string;
      name: string;
      slug: string;
      publicCode: string | null;
      logoUrl: string | null;
    };
  }>;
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

const businessStatusLabels: Record<string, string> = {
  PENDING: "در انتظار",
  ACTIVE: "فعال",
  REJECTED: "رد‌شده",
  SUSPENDED: "معلق",
};

const reportStatusLabels: Record<string, string> = {
  OPEN: "باز",
  RESOLVED: "رسیدگی‌شده",
  DISMISSED: "ردشده",
};

const reportStatusVariant: Record<
  string,
  "success" | "warning" | "danger"
> = {
  OPEN: "warning",
  RESOLVED: "success",
  DISMISSED: "danger",
};

const statusVariant: Record<
  string,
  "default" | "success" | "warning" | "danger"
> = {
  ACTIVE: "success",
  PENDING: "warning",
  SUSPENDED: "danger",
  REJECTED: "danger",
};

const inquiryTypeLabels: Record<string, string> = {
  IDENTITY: "استعلام هویتی",
  SHAHKAR: "شاهکار",
  CARD: "کارت بانکی",
  LICENSE: "اعتبار مجوز شغلی",
};

const inquiryStatusLabels: Record<string, string> = {
  PENDING: "در انتظار",
  RUNNING: "در حال انجام",
  SUCCESS: "موفق",
  FAILED: "ناموفق",
};

const inquiryStatusVariant: Record<
  string,
  "default" | "success" | "warning" | "danger"
> = {
  SUCCESS: "success",
  FAILED: "danger",
  RUNNING: "warning",
  PENDING: "default",
};

const orderStatusLabels: Record<string, string> = {
  PENDING: "در انتظار پرداخت",
  PAID: "پرداخت‌شده",
  FAILED: "ناموفق",
  REFUNDED: "مسترد",
};

function formatDate(value: string | null): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

const SECTION_PAGE_SIZE = 5;

function PagedSection<T>({
  title,
  items,
  renderItem,
}: {
  title: string;
  items: T[];
  renderItem: (item: T) => ReactNode;
}) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / SECTION_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = items.slice(
    (safePage - 1) * SECTION_PAGE_SIZE,
    safePage * SECTION_PAGE_SIZE,
  );
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-sm font-semibold">{title}</h4>
        <span className="text-xs text-muted-foreground">
          {fa(items.length)} مورد
        </span>
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl bg-muted/50 px-3 py-3 text-center text-xs text-muted-foreground">
          موردی ثبت نشده است.
        </p>
      ) : (
        <>
          <ul className="space-y-2">{visible.map(renderItem)}</ul>
          <Pagination
            page={safePage}
            pageSize={SECTION_PAGE_SIZE}
            total={items.length}
            onPageChange={setPage}
          />
        </>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border px-3 py-2 text-center">
      <div className="text-lg font-semibold">{fa(value)}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

export function UserDetail({ userId }: { userId: string }) {
  const router = useRouter();
  const [detail, setDetail] = useState<UserDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [walletTxPage, setWalletTxPage] = useState(1);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    apiRequest<UserDetailData>(`/admin/users/${userId}`)
      .then((data) => setDetail(data))
      .catch((caught: unknown) => setError((caught as Error).message))
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeStatus(status: "ACTIVE" | "SUSPENDED") {
    if (busy) {
      return;
    }
    setBusy(true);
    setActionError("");
    try {
      const updated = await apiRequest<{ id: string; status: string }>(
        `/admin/users/${userId}/status`,
        { method: "PATCH", body: JSON.stringify({ status }) },
      );
      setDetail((current) =>
        current
          ? { ...current, user: { ...current.user, status: updated.status } }
          : current,
      );
    } catch (caught) {
      setActionError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeUser() {
    if (deleting) {
      return;
    }
    setDeleting(true);
    setActionError("");
    try {
      await apiRequest(`/admin/users/${userId}`, { method: "DELETE" });
      router.push("/admin/users");
    } catch (caught) {
      setActionError((caught as Error).message);
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-destructive">{error || "کاربر یافت نشد"}</p>
        <Link
          href="/admin/users"
          className="mt-3 inline-flex items-center gap-1 text-sm text-brand hover:underline"
        >
          <ArrowRight className="size-4" />
          بازگشت به کاربران
        </Link>
      </Card>
    );
  }

  const { user } = detail;
  const isSuspended = user.status === "SUSPENDED";
  const isAdmin = user.role === "ADMIN";

  const managementSubscriptions = Array.from(
    new Map(
      [
        ...detail.businesses.flatMap((business) =>
          business.packageSubscriptions.map((sub) => ({
            ...sub,
            businessId: business.id,
            businessName: business.name,
            relation: "مالک",
          })),
        ),
        ...detail.memberships.flatMap((membership) =>
          membership.business.packageSubscriptions.map((sub) => ({
            ...sub,
            businessId: membership.business.id,
            businessName: membership.business.name,
            relation: "عضو",
          })),
        ),
      ].map((sub) => [sub.id, sub]),
    ).values(),
  );

  const walletTxTotalPages = Math.max(
    1,
    Math.ceil(detail.walletTransactions.length / SECTION_PAGE_SIZE),
  );
  const walletTxSafePage = Math.min(walletTxPage, walletTxTotalPages);
  const walletTxVisible = detail.walletTransactions.slice(
    (walletTxSafePage - 1) * SECTION_PAGE_SIZE,
    walletTxSafePage * SECTION_PAGE_SIZE,
  );

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link
              href="/admin/users"
              className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowRight className="size-3.5" />
              بازگشت به کاربران
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold">{user.fullName}</h3>
              {user.identityVerifiedAt ? (
                <span title="هویت تاییدشده">
                  <ShieldCheck className="size-4 text-success" />
                </span>
              ) : null}
              {user.licenseVerifiedAt ? (
                <span title="مجوز شغلی تاییدشده">
                  <BadgeCheck className="size-4 text-brand" />
                </span>
              ) : null}
              <Badge variant="brand">
                {roleLabels[user.role] ?? user.role}
              </Badge>
              <Badge variant={statusVariant[user.status] ?? "warning"}>
                {statusLabels[user.status] ?? user.status}
              </Badge>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            {isAdmin ? (
              <span className="text-xs text-muted-foreground">
                حساب ادمین قابل مسدودسازی نیست.
              </span>
            ) : (
              <>
                <Button
                  type="button"
                  variant={isSuspended ? "primary" : "danger"}
                  onClick={() =>
                    changeStatus(isSuspended ? "ACTIVE" : "SUSPENDED")
                  }
                  loading={busy}
                >
                  {isSuspended ? (
                    <CheckCircle2 className="size-4" strokeWidth={1.75} />
                  ) : (
                    <Ban className="size-4" strokeWidth={1.75} />
                  )}
                  {isSuspended ? "فعال‌سازی حساب" : "غیرفعال / بلاک کردن"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  onClick={() => setDeleteOpen(true)}
                  loading={deleting}
                >
                  <Trash2 className="size-4" strokeWidth={1.75} />
                  حذف کاربر
                </Button>
              </>
            )}
            {actionError ? (
              <p className="text-xs text-destructive">{actionError}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="w-40 p-2 text-start font-medium">ویژگی</th>
                <th className="p-2 text-start font-medium">مقدار</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">موبایل</td>
                <td className="p-2">
                  <span dir="ltr">{user.phone || "—"}</span>
                </td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">ایمیل</td>
                <td className="p-2">
                  <span dir="ltr">{user.email || "—"}</span>
                </td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">شناسه</td>
                <td className="p-2">
                  <span dir="ltr" className="font-mono text-xs">
                    {user.id}
                  </span>
                </td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">کد ملی</td>
                <td className="p-2">
                  <span dir="ltr">{user.nationalId || "—"}</span>
                </td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">تاریخ تولد</td>
                <td className="p-2">
                  <span dir="ltr">{user.birthDate || "—"}</span>
                </td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">تاریخ عضویت</td>
                <td className="p-2">{formatDate(user.createdAt)}</td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">آخرین ورود</td>
                <td className="p-2">{formatDate(user.lastLoginAt)}</td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">
                  آخرین بروزرسانی
                </td>
                <td className="p-2">{formatDate(user.updatedAt)}</td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="p-2 text-muted-foreground">احراز هویت</td>
                <td className="p-2">
                  {user.identityVerifiedAt ? (
                    <Badge variant="success">
                      <ShieldCheck className="size-3.5" />
                      تایید‌شده
                    </Badge>
                  ) : (
                    <Badge variant="warning">تکمیل نشده</Badge>
                  )}
                </td>
              </tr>
              <tr>
                <td className="p-2 text-muted-foreground">مجوز شغلی</td>
                <td className="p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {user.licenseVerifiedAt ? (
                      <Badge variant="brand">
                        <BadgeCheck className="size-3.5" />
                        تایید‌شده
                      </Badge>
                    ) : (
                      <Badge variant="default">تکمیل نشده</Badge>
                    )}
                    {user.licenseTrackingCode ? (
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] text-muted-foreground"
                      >
                        {user.licenseTrackingCode}
                      </span>
                    ) : null}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="کسب‌وکار" value={detail.counts.businesses} />
          <Stat label="عضویت" value={detail.counts.memberships} />
          <Stat label="پیام ارسالی" value={detail.counts.sentMessages} />
          <Stat label="پیام دریافتی" value={detail.counts.receivedMessages} />
          <Stat label="استعلام انجام‌شده" value={detail.counts.inquiryRequests} />
          <Stat label="سفارش استعلام" value={detail.counts.inquiryOrders} />
          <Stat label="شماره تاییدشده" value={detail.counts.verifiedContacts} />
          <Stat label="کارت تاییدشده" value={detail.counts.verifiedBankAccounts} />
          <Stat label="اعلان" value={detail.counts.notifications} />
          <Stat label="پیامک/ایمیل" value={detail.counts.outboundMessages} />
          <Stat label="گزارش" value={detail.counts.reports} />
          <Stat label="پست نوشته‌شده" value={detail.counts.posts} />
          <Stat label="پست بازبینی‌شده" value={detail.counts.reviewedPosts} />
          <Stat label="نظر پست" value={detail.counts.postComments} />
          <Stat label="لایک پست" value={detail.counts.postLikes} />
          <Stat label="اشتراک پست" value={detail.counts.postShares} />
          <Stat label="ذخیره پست" value={detail.counts.postBookmarks} />
          <Stat label="دنبال‌کردن کسب‌وکار" value={detail.counts.follows} />
          <Stat label="ادمین کسب‌وکار" value={detail.counts.delegatedAdmins} />
          <Stat label="دعوت ادمین" value={detail.counts.invitedBusinessAdmins} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2">
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <WalletIcon className="size-4 text-brand" />
            موجودی کیف پول
          </span>
          <span className="flex items-center gap-2">
            <span className="text-sm font-semibold">
              {formatToman(detail.wallet?.balance ?? 0)}
            </span>
            <Badge variant={detail.wallet?.isActive ? "success" : "warning"}>
              {detail.wallet?.isActive ? "فعال" : "غیرفعال"}
            </Badge>
          </span>
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-semibold">تراکنش‌های کیف پول</h4>
          <span className="text-xs text-muted-foreground">
            {fa(detail.walletTransactions.length)} مورد
          </span>
        </div>
        {detail.walletTransactions.length === 0 ? (
          <p className="rounded-xl bg-muted/50 px-3 py-3 text-center text-xs text-muted-foreground">
            تراکنشی ثبت نشده است.
          </p>
        ) : (
          <>
            <WalletTransactionsTable items={walletTxVisible} />
            <Pagination
              page={walletTxSafePage}
              pageSize={SECTION_PAGE_SIZE}
              total={detail.walletTransactions.length}
              onPageChange={setWalletTxPage}
            />
          </>
        )}
      </Card>

      <PagedSection
        title="شماره‌های تماس تاییدشده"
        items={detail.verifiedContacts}
        renderItem={(contact) => (
          <li
            key={contact.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
          >
            <span className="flex items-center gap-2">
              <Phone className="size-4 text-brand" />
              <span dir="ltr">{contact.phone}</span>
            </span>
            <span className="text-xs text-muted-foreground">
              کد ملی {fa(contact.nationalId)} · {formatDate(contact.verifiedAt)}
            </span>
          </li>
        )}
      />

      <PagedSection
        title="کارت‌های بانکی تاییدشده"
        items={detail.verifiedBankAccounts}
        renderItem={(bank) => (
          <li
            key={bank.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <span className="flex items-center gap-2">
                <CreditCard className="size-4 text-brand" />
                <span dir="ltr">{bank.cardNumber}</span>
              </span>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {bank.bankName ?? "—"}
                {bank.iban ? ` · ${bank.iban}` : ""}
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {formatDate(bank.verifiedAt)}
            </span>
          </li>
        )}
      />

      <PagedSection
        title="استعلام‌های انجام‌شده"
        items={detail.inquiryRequests}
        renderItem={(request) => (
          <li
            key={request.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="font-medium">
                {inquiryTypeLabels[request.type] ?? request.type}
                <span dir="ltr" className="ms-2 text-xs text-muted-foreground">
                  {request.serviceSlug}
                </span>
              </p>
              <p className="text-xs text-muted-foreground">
                {request.message ?? "—"}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>
                {request.price > 0 ? formatToman(request.price) : "رایگان"}
              </span>
              <Badge variant={inquiryStatusVariant[request.status] ?? "default"}>
                {inquiryStatusLabels[request.status] ?? request.status}
              </Badge>
              <span>{formatDate(request.executedAt ?? request.createdAt)}</span>
            </div>
          </li>
        )}
      />

      <PagedSection
        title="تراکنش‌های استعلام (سفارش‌ها)"
        items={detail.inquiryOrders}
        renderItem={(order) => (
          <li
            key={order.id}
            className="rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p dir="ltr" className="font-mono text-xs">
                  {order.invoiceNumber}
                </p>
                <p className="text-xs text-muted-foreground">
                  {order.requests.length} استعلام
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>{formatToman(order.amount)}</span>
                <Badge
                  variant={
                    order.status === "PAID"
                      ? "success"
                      : order.status === "PENDING"
                        ? "warning"
                        : order.status === "FAILED"
                          ? "danger"
                          : "default"
                  }
                >
                  {orderStatusLabels[order.status] ?? order.status}
                </Badge>
                <span>{formatDate(order.paidAt ?? order.createdAt)}</span>
              </div>
            </div>
            {order.requests.length ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {order.requests.map((request) => (
                  <span
                    key={request.id}
                    className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
                  >
                    {inquiryTypeLabels[request.type] ?? request.type}
                  </span>
                ))}
              </div>
            ) : null}
          </li>
        )}
      />

      <PagedSection
        title="کسب‌وکارها"
        items={detail.businesses}
        renderItem={(business) => (
          <li
            key={business.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <Link
                href={`/admin/businesses/${business.id}`}
                className="truncate font-medium hover:text-brand hover:underline"
              >
                {business.name}
              </Link>
              <div className="text-xs text-muted-foreground">
                {business.managerName || "—"} · {business.city?.name ?? "—"} ·{" "}
                {business.category?.name ?? "—"}
              </div>
            </div>
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              {business.isVerified ? (
                <Badge variant="success">تأییدشده</Badge>
              ) : null}
              <Badge variant={statusVariant[business.status] ?? "warning"}>
                {businessStatusLabels[business.status] ?? business.status}
              </Badge>
            </span>
          </li>
        )}
      />

      <PagedSection
        title="گزارش‌های ثبت‌شده"
        items={detail.reports}
        renderItem={(report) => (
          <li
            key={report.id}
            className="rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={`/admin/businesses/${report.business.id}`}
                  className="font-medium hover:text-brand hover:underline"
                >
                  {report.business.name}
                </Link>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {report.reason}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Badge
                  variant={reportStatusVariant[report.status] ?? "warning"}
                >
                  {reportStatusLabels[report.status] ?? report.status}
                </Badge>
                <span>{formatDate(report.createdAt)}</span>
              </div>
            </div>
            {report.details ? (
              <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
                {report.details}
              </p>
            ) : null}
          </li>
        )}
      />

      <PagedSection
        title="اشتراک بسته‌های مدیریت"
        items={managementSubscriptions}
        renderItem={(sub) => (
          <li
            key={sub.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="font-medium">{sub.package.name}</p>
              <p className="text-xs text-muted-foreground">
                {sub.businessName} · {sub.relation} ·{" "}
                {formatToman(sub.package.price)}
              </p>
            </div>
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <Badge
                variant={
                  sub.status === "ACTIVE"
                    ? "success"
                    : sub.status === "EXPIRED"
                      ? "warning"
                      : "default"
                }
              >
                {sub.status === "ACTIVE"
                  ? "فعال"
                  : sub.status === "EXPIRED"
                    ? "منقضی"
                    : "لغوشده"}
              </Badge>
              <span>
                {sub.expiresAt ? `تا ${formatDate(sub.expiresAt)}` : "بدون انقضا"}
              </span>
            </span>
          </li>
        )}
      />

      <PagedSection
        title="تراکنش‌ها"
        items={detail.payments}
        renderItem={(payment) => (
          <li
            key={payment.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="font-medium">{payment.packageName}</p>
              <p dir="ltr" className="text-xs text-muted-foreground">
                {payment.invoiceNumber}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>{formatToman(payment.amount)}</span>
              <Badge
                variant={
                  payment.status === "PAID"
                    ? "success"
                    : payment.status === "PENDING"
                      ? "warning"
                      : payment.status === "FAILED"
                        ? "danger"
                        : "default"
                }
              >
                {payment.status === "PAID"
                  ? "پرداخت‌شده"
                  : payment.status === "PENDING"
                    ? "در انتظار"
                    : payment.status === "FAILED"
                      ? "ناموفق"
                      : "مسترد"}
              </Badge>
              <span>{formatDate(payment.paidAt ?? payment.createdAt)}</span>
            </div>
          </li>
        )}
      />

      <PagedSection
        title="پیام‌های ارسالی"
        items={detail.messages.sent}
        renderItem={(message) => (
          <li
            key={message.id}
            className="rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                به {message.receiver.fullName}
                {message.receiver.phone ? ` · ${message.receiver.phone}` : ""}
              </span>
              <span>{formatDate(message.createdAt)}</span>
            </div>
            <p className="mt-1 line-clamp-3">{message.body}</p>
          </li>
        )}
      />

      <PagedSection
        title="پیام‌های دریافتی"
        items={detail.messages.received}
        renderItem={(message) => (
          <li
            key={message.id}
            className="rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                از {message.sender.fullName}
                {message.sender.phone ? ` · ${message.sender.phone}` : ""}
              </span>
              <span>{formatDate(message.createdAt)}</span>
            </div>
            <p className="mt-1 line-clamp-3">{message.body}</p>
          </li>
        )}
      />

      <PagedSection
        title="اعلان‌های کاربر"
        items={detail.notifications}
        renderItem={(item) => (
          <li key={item.id}>
            <NotificationCard
              variant="compact"
              title={item.title}
              body={item.body}
              createdAt={item.createdAt}
              unread={!item.readAt}
              meta={
                <>
                  {item.eventKey ? (
                    <span dir="ltr">{item.eventKey}</span>
                  ) : null}
                  <span>{item.readAt ? "خوانده‌شده" : "خوانده‌نشده"}</span>
                  {item.archivedAt ? <span>آرشیو</span> : null}
                </>
              }
            />
          </li>
        )}
      />

      <PagedSection
        title="پیامک‌ها و ایمیل‌های ارسالی"
        items={detail.outboundMessages}
        renderItem={(item) => (
          <li
            key={item.id}
            className="rounded-xl border border-border px-3 py-2 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {item.channel === "SMS" ? "پیامک" : "ایمیل"} ·{" "}
                <span dir="ltr">{item.recipient}</span>
              </span>
              <span>{formatDate(item.createdAt)}</span>
            </div>
            {item.subject ? (
              <p className="mt-1 text-xs font-medium">{item.subject}</p>
            ) : null}
            <p className="mt-1 line-clamp-3 text-xs">{item.body}</p>
            <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
              <span>{item.status}</span>
              <span>{formatToman(item.price)}</span>
              <span>{item.billingStatus}</span>
              {item.invoiceNumber ? (
                <span dir="ltr">{item.invoiceNumber}</span>
              ) : null}
              {item.error ? (
                <span className="text-destructive">{item.error}</span>
              ) : null}
            </div>
          </li>
        )}
      />
      <ConfirmDeleteDialog
        open={deleteOpen}
        busy={deleting}
        title="حذف کاربر"
        description="با حذف این کاربر، تمامی اطلاعات مرتبط با او (کسب‌وکارها، آگهی‌ها، استعلام‌ها، پیام‌ها و...) برای همیشه حذف می‌شود. این عملیات قابل بازگشت نیست."
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void removeUser()}
      />
    </div>
  );
}
