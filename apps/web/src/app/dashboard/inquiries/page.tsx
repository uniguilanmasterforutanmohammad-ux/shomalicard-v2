"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CreditCard,
  Loader2,
  Lock,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { BirthdayPicker } from "@/components/ui/birthday-picker";
import { CardNumberInput } from "@/components/ui/card-number-input";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { PageLoader } from "@/components/ui/page-loader";
import {
  PaymentMethods,
  type PaymentMethodOption,
} from "@/components/ui/payment-methods";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  apiRequest,
  type InquiryOrderData,
  type InquiryRequestData,
  type MyInquiriesOverview,
  type PayInquiriesResponse,
  type WalletOverviewData,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { isValidCardNumber } from "@/lib/card-number";
import { normalizeIranMobile } from "@/lib/phone";
import { fa, formatToman } from "@/lib/utils";

type ModalKind = "identity" | "phone" | "card" | "license" | null;

const TYPE_LABEL: Record<string, string> = {
  IDENTITY: "استعلام هویتی",
  SHAHKAR: "شاهکار (تطابق موبایل و کد ملی)",
  CARD: "کارت بانکی (تطابق + شبا)",
  LICENSE: "اعتبار مجوز شغلی",
};

function inputSummary(request: InquiryRequestData): string {
  const input = request.input as Record<string, unknown>;
  if (request.type === "IDENTITY") {
    return `کد ملی ${input.nationalCode ?? "—"} · تولد ${input.birthDate ?? "—"}`;
  }
  if (request.type === "SHAHKAR") {
    return `موبایل ${input.mobile ?? "—"}`;
  }
  if (request.type === "LICENSE") {
    return `کد رهگیری ${input.trackingCode ?? "—"}`;
  }
  return `کارت ${input.cardNumber ?? "—"}`;
}

function statusBadge(status: string) {
  if (status === "SUCCESS") {
    return <Badge variant="success">موفق</Badge>;
  }
  if (status === "FAILED") {
    return <Badge variant="warning">ناموفق</Badge>;
  }
  return <Badge variant="default">در انتظار</Badge>;
}

function MyInquiries() {
  const { user, loading } = useCurrentUser();
  const [overview, setOverview] = useState<MyInquiriesOverview | null>(null);
  const [transactions, setTransactions] = useState<InquiryOrderData[]>([]);
  const [wallet, setWallet] = useState<WalletOverviewData | null>(null);
  const [tab, setTab] = useState<"inquiries" | "transactions">("inquiries");
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState<ModalKind>(null);
  const [nationalCode, setNationalCode] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phone, setPhone] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [payMethod, setPayMethod] = useState<"wallet" | "gateway">("gateway");
  const [deleteTarget, setDeleteTarget] =
    useState<InquiryRequestData | null>(null);
  const pendingRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const [data, tx, walletData] = await Promise.all([
        apiRequest<MyInquiriesOverview>("/me/inquiries"),
        apiRequest<InquiryOrderData[]>("/me/inquiries/transactions"),
        apiRequest<WalletOverviewData>("/me/wallet").catch(() => null),
      ]);
      setOverview(data);
      setTransactions(tx);
      setWallet(walletData);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void load();
    }
  }, [user, load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    if (!payment) {
      return;
    }
    if (payment === "success") {
      setNotice("پرداخت با موفقیت انجام شد و استعلام‌ها اجرا شدند.");
    } else if (payment === "failed") {
      setError("پرداخت ناموفق بود یا لغو شد.");
    }
    window.history.replaceState({}, "", window.location.pathname);
  }, []);

  const total = useMemo(
    () => (overview?.pending ?? []).reduce((sum, row) => sum + row.price, 0),
    [overview],
  );

  const pendingIdentity = useMemo(
    () =>
      (overview?.pending ?? []).some(
        (row) => row.type === "IDENTITY" || row.type === "SHAHKAR",
      ),
    [overview],
  );

  const hasPhone = Boolean(overview?.user.phone);

  const walletBalance = wallet?.wallet.balance ?? 0;
  const walletUsable = Boolean(wallet?.effectiveActive);

  useEffect(() => {
    if (walletUsable && total > 0 && walletBalance >= total) {
      setPayMethod("wallet");
    } else {
      setPayMethod("gateway");
    }
  }, [walletUsable, walletBalance, total]);

  const paymentMethods: PaymentMethodOption[] = useMemo(
    () => [
      {
        id: "wallet",
        kind: "wallet",
        name: "پرداخت با کیف پول",
        balance: walletBalance,
        disabled: wallet !== null && !walletUsable,
        disabledReason:
          wallet !== null && !walletUsable
            ? overview?.identityVerified === false
              ? "کیف پول پس از تایید کد ملی فعال می‌شود"
              : "کیف پول شما غیرفعال است"
            : undefined,
      },
      {
        id: "gateway",
        kind: "gateway",
        name: "پرداخت با کارت بانکی",
      },
    ],
    [wallet, walletBalance, walletUsable, overview?.identityVerified],
  );

  function scrollToPending() {
    pendingRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function closeModal() {
    setModal(null);
    setNationalCode("");
    setBirthDate("");
    setPhone("");
    setCardNumber("");
    setTrackingCode("");
  }

  async function submitModal() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (modal === "identity") {
        const payload: { nationalCode: string; birthDate: string; phone?: string } =
          { nationalCode, birthDate };
        if (!hasPhone) {
          payload.phone = phone;
        }
        const data = await apiRequest<MyInquiriesOverview>(
          "/me/inquiries/identity",
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
        );
        setOverview(data);
        setNotice("استعلام هویتی و شاهکار به لیست پرداخت اضافه شد.");
      } else if (modal === "phone") {
        const data = await apiRequest<MyInquiriesOverview>(
          "/me/inquiries/phone",
          { method: "POST", body: JSON.stringify({ phone }) },
        );
        setOverview(data);
        setNotice("شماره تماس به لیست پرداخت اضافه شد.");
      } else if (modal === "card") {
        const data = await apiRequest<MyInquiriesOverview>(
          "/me/inquiries/card",
          { method: "POST", body: JSON.stringify({ cardNumber }) },
        );
        setOverview(data);
        setNotice("کارت بانکی به لیست پرداخت اضافه شد.");
      } else if (modal === "license") {
        const data = await apiRequest<MyInquiriesOverview>(
          "/me/inquiries/license",
          { method: "POST", body: JSON.stringify({ trackingCode }) },
        );
        setOverview(data);
        setNotice("استعلام اعتبار مجوز شغلی به لیست پرداخت اضافه شد.");
      }
      closeModal();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removePending() {
    if (!deleteTarget) {
      return;
    }
    const id = deleteTarget.id;
    setBusy(true);
    setError("");
    try {
      const data = await apiRequest<MyInquiriesOverview>(
        `/me/inquiries/pending/${id}`,
        { method: "DELETE" },
      );
      setOverview(data);
      setDeleteTarget(null);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function payAndRun(method: "wallet" | "gateway") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<PayInquiriesResponse>("/me/inquiries/pay", {
        method: "POST",
        body: JSON.stringify({ method }),
      });
      if (result.mode === "gateway") {
        window.location.assign(result.paymentUrl);
        return;
      }
      setOverview(result.overview);
      const failed = result.results.filter((row) => row.status === "FAILED");
      const paidWithWallet = result.mode === "wallet";
      setNotice(
        failed.length > 0
          ? `${paidWithWallet ? "پرداخت از کیف پول انجام شد" : "پرداخت انجام شد"}؛ ${fa(failed.length)} استعلام ناموفق بود.`
          : paidWithWallet
            ? "پرداخت از کیف پول انجام شد و همه استعلام‌ها با موفقیت تایید شدند."
            : "پرداخت انجام شد و همه استعلام‌ها با موفقیت تایید شدند.",
      );
      if (result.mergedUserId) {
        setNotice(
          "این کد ملی قبلاً ثبت شده بود؛ شماره جدید به حساب قبلی شما اضافه شد.",
        );
        window.setTimeout(() => window.location.reload(), 1200);
      }
      const [tx, walletData] = await Promise.all([
        apiRequest<InquiryOrderData[]>("/me/inquiries/transactions"),
        apiRequest<WalletOverviewData>("/me/wallet").catch(() => null),
      ]);
      setTransactions(tx);
      setWallet(walletData);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user) {
    return <PageLoader />;
  }
  if (fetching && !overview) {
    return <PageLoader />;
  }

  const canSubmit =
    modal === "identity"
      ? nationalCode.trim().length > 0 &&
        Boolean(birthDate) &&
        (hasPhone || normalizeIranMobile(phone) !== null)
      : modal === "phone"
        ? phone.trim().length > 0
        : modal === "card"
          ? isValidCardNumber(cardNumber)
          : trackingCode.trim().length > 0;

  return (
    <PanelLayout
      variant="user"
      title="استعلامی‌های من"
      subtitle="احراز هویت، شماره‌های تماس و کارت‌های بانکی تاییدشده شما"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      {overview?.mode === "simulate" ? (
        <p className="mb-4 rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">
          حالت استعلام آزمایشی فعال است؛ نتیجه‌ها واقعی نیستند. برای استعلام
          واقعی، مدیر سامانه باید حالت استعلام را روی «live» بگذارد.
        </p>
      ) : null}
      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      <div className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {(
          [
            { value: "inquiries", label: "استعلام‌ها" },
            { value: "transactions", label: "تراکنش‌ها" },
          ] as const
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setTab(item.value)}
            className={
              tab === item.value
                ? "rounded-lg bg-card px-3 py-1.5 text-sm font-medium text-foreground shadow-sm"
                : "rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "inquiries" ? (
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span
                  className={
                    overview?.identityVerified
                      ? "rounded-xl bg-success/15 p-2 text-success"
                      : "rounded-xl bg-warning/15 p-2 text-warning"
                  }
                >
                  {overview?.identityVerified ? (
                    <ShieldCheck className="size-5" />
                  ) : (
                    <ShieldAlert className="size-5" />
                  )}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">استعلام هویتی</h3>
                    {overview?.identityVerified ? (
                      <Badge variant="success">تایید شده</Badge>
                    ) : (
                      <Badge variant="warning">تکمیل نشده</Badge>
                    )}
                  </div>
                  {overview?.identityVerified ? (
                    <div className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                      <p>
                        {overview.user.firstName || overview.user.lastName
                          ? `${overview.user.firstName ?? ""} ${overview.user.lastName ?? ""}`
                          : overview.user.fullName}
                        <Lock className="ms-1 inline size-3" />
                      </p>
                      <p dir="ltr">کد ملی: {overview.user.nationalId ?? "—"}</p>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {hasPhone
                        ? "برای استفاده از امکانات، ابتدا کد ملی و تاریخ تولد خود را ثبت و استعلام کنید."
                        : "برای استفاده از امکانات، ابتدا کد ملی، تاریخ تولد و شماره موبایل خود را ثبت و استعلام کنید."}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {!overview?.identityVerified ? (
                  pendingIdentity ? (
                    <Button onClick={scrollToPending}>
                      <Receipt className="size-4" />
                      پرداخت
                    </Button>
                  ) : (
                    <Button onClick={() => setModal("identity")}>
                      <UserCheck className="size-4" />
                      تکمیل احراز هویت
                    </Button>
                  )
                ) : null}
              </div>
            </div>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 font-semibold">
                    <Phone className="size-4 text-brand" />
                    شماره‌های تماس تاییدشده
                  </h3>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!overview?.identityVerified}
                    onClick={() => setModal("phone")}
                  >
                    <Plus className="size-4" />
                    افزودن شماره تماس
                  </Button>
                </div>
              </div>
              {overview?.contacts.length ? (
                <ul className="divide-y divide-border">
                  {overview.contacts.map((contact) => (
                    <li
                      key={contact.id}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <span dir="ltr">{contact.phone}</span>
                      <Badge variant="success">تایید شده</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-4 text-sm text-muted-foreground">
                  هنوز شماره‌ای تایید نشده است.
                </p>
              )}
            </Card>

            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 font-semibold">
                    <CreditCard className="size-4 text-brand" />
                    کارت‌های بانکی تاییدشده
                  </h3>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!overview?.identityVerified}
                    onClick={() => setModal("card")}
                  >
                    <Plus className="size-4" />
                    افزودن کارت / حساب
                  </Button>
                </div>
              </div>
              {overview?.bankAccounts.length ? (
                <ul className="divide-y divide-border">
                  {overview.bankAccounts.map((bank) => (
                    <li key={bank.id} className="py-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span dir="ltr">{bank.cardNumber}</span>
                        <Badge variant="success">تایید شده</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {bank.bankName ?? "—"}
                        {bank.iban ? ` · ${bank.iban}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-4 text-sm text-muted-foreground">
                  هنوز کارتی تایید نشده است.
                </p>
              )}
            </Card>
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span
                  className={
                    overview?.licenseVerified
                      ? "rounded-xl bg-brand/15 p-2 text-brand"
                      : "rounded-xl bg-muted p-2 text-muted-foreground"
                  }
                >
                  <BadgeCheck className="size-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">اعتبار مجوز شغلی</h3>
                    {overview?.licenseVerified ? (
                      <Badge variant="brand">
                        <BadgeCheck className="size-3.5" />
                        تایید شده
                      </Badge>
                    ) : (
                      <Badge variant="default">تکمیل نشده</Badge>
                    )}
                  </div>
                  {overview?.licenseVerified ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      مجوز شغلی شما تایید شده است و تیک آبی کاربری فعال است.
                      {overview.user.licenseTrackingCode ? (
                        <span dir="ltr" className="ms-2 font-mono text-xs">
                          {overview.user.licenseTrackingCode}
                        </span>
                      ) : null}
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      با استعلام اعتبار مجوز شغلی، تیک آبی کاربری و امکان افزودن
                      گواهی به کسب‌وکار فعال می‌شود.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  disabled={!overview?.identityVerified}
                  onClick={() => setModal("license")}
                >
                  <BadgeCheck className="size-4" />
                  استعلام مجوز
                </Button>
              </div>
            </div>
          </Card>

          <div ref={pendingRef}>
            <Card className="p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">در انتظار پرداخت و استعلام</h3>
                <div className="flex flex-wrap items-center gap-3">
                  {wallet ? (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Wallet className="size-3.5" />
                      موجودی کیف پول:{" "}
                      <span className="font-medium text-foreground">
                        {formatToman(walletBalance)}
                      </span>
                    </span>
                  ) : null}
                  <span className="text-sm text-muted-foreground">
                    مبلغ کل: {formatToman(total)}
                  </span>
                </div>
              </div>
              {overview?.pending.length ? (
                <>
                  <ul className="divide-y divide-border">
                    {overview.pending.map((request) => (
                      <li
                        key={request.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium">
                            {TYPE_LABEL[request.type] ?? request.type}
                          </p>
                          <p
                            dir="ltr"
                            className="mt-0.5 text-xs text-muted-foreground"
                          >
                            {inputSummary(request)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {formatToman(request.price)}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => setDeleteTarget(request)}
                          >
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 border-t border-border pt-4">
                    <p className="mb-2 text-sm font-medium">روش پرداخت</p>
                    <PaymentMethods
                      methods={paymentMethods}
                      value={payMethod}
                      onChange={(id) =>
                        setPayMethod(id === "wallet" ? "wallet" : "gateway")
                      }
                      amount={total}
                      name="inquiry-payment-method"
                    />
                    <Button
                      className="mt-3 w-full"
                      disabled={busy}
                      onClick={() => void payAndRun(payMethod)}
                    >
                      {busy ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Receipt className="size-4" />
                      )}
                      پرداخت و استعلام
                    </Button>
                  </div>
                </>
              ) : (
                <p className="py-4 text-sm text-muted-foreground">
                  موردی در انتظار پرداخت نیست. با دکمه‌های بالا استعلام جدید
                  اضافه کنید.
                </p>
              )}
            </Card>
          </div>

          {overview?.recent.length ? (
            <Card className="p-5">
              <h3 className="mb-3 font-semibold">آخرین استعلام‌ها</h3>
              <ul className="divide-y divide-border">
                {overview.recent.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">
                        {TYPE_LABEL[request.type] ?? request.type}
                      </p>
                      <p
                        dir="ltr"
                        className="mt-0.5 text-xs text-muted-foreground"
                      >
                        {inputSummary(request)}
                      </p>
                      {request.message ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {request.message}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      {statusBadge(request.status)}
                      {request.status === "FAILED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (request.type === "SHAHKAR") {
                              setPhone(
                                String(
                                  (request.input as { mobile?: string })
                                    .mobile ?? "",
                                ),
                              );
                              setModal("phone");
                            } else if (request.type === "CARD") {
                              setCardNumber(
                                String(
                                  (request.input as { cardNumber?: string })
                                    .cardNumber ?? "",
                                ),
                              );
                              setModal("card");
                            } else if (request.type === "LICENSE") {
                              setTrackingCode(
                                String(
                                  (request.input as { trackingCode?: string })
                                    .trackingCode ?? "",
                                ),
                              );
                              setModal("license");
                            } else {
                              const input = request.input as {
                                nationalCode?: string;
                                birthDate?: string;
                              };
                              setNationalCode(input.nationalCode ?? "");
                              setBirthDate(input.birthDate ?? "");
                              setModal("identity");
                            }
                          }}
                        >
                          <RefreshCw className="size-4" />
                          تلاش مجدد
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      ) : (
        <Card className="overflow-hidden">
          {transactions.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              هنوز تراکنشی ثبت نشده است.
            </p>
          ) : (
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">شماره فاکتور</th>
                    <th className="px-4 py-3 text-start font-medium">تاریخ</th>
                    <th className="px-4 py-3 text-start font-medium">مبلغ</th>
                    <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                    <th className="px-4 py-3 text-start font-medium">فاکتور</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((order) => (
                    <tr
                      key={order.id}
                      className="border-b border-border last:border-0"
                    >
                      <td data-label="شماره فاکتور" dir="ltr" className="px-4 py-3">
                        {order.invoiceNumber}
                      </td>
                      <td
                        data-label="تاریخ"
                        className="px-4 py-3 text-xs text-muted-foreground"
                      >
                        {new Date(order.createdAt).toLocaleDateString("fa-IR")}
                      </td>
                      <td data-label="مبلغ" className="px-4 py-3">
                        {formatToman(order.amount)}
                      </td>
                      <td data-label="وضعیت" className="px-4 py-3">
                        <Badge variant="success">پرداخت شده</Badge>
                      </td>
                      <td data-label="" className="px-4 py-3">
                        <Link
                          href={`/dashboard/inquiries/transactions/${order.id}`}
                          className="text-brand hover:underline"
                        >
                          مشاهده
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {modal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">
                {modal === "identity"
                  ? "تکمیل احراز هویت"
                  : modal === "phone"
                    ? "افزودن شماره تماس"
                    : modal === "card"
                      ? "افزودن کارت بانکی"
                      : "استعلام اعتبار مجوز شغلی"}
              </h3>
              <button type="button" onClick={closeModal} aria-label="بستن">
                <X className="size-5 text-muted-foreground" />
              </button>
            </div>
            <div className="space-y-3">
              {modal === "identity" ? (
                <>
                  <div>
                    <Label htmlFor="inq-nid">کد ملی</Label>
                    <Input
                      id="inq-nid"
                      dir="ltr"
                      inputMode="numeric"
                      value={nationalCode}
                      onChange={(event) => setNationalCode(event.target.value)}
                      placeholder="0012345678"
                    />
                  </div>
                  <div>
                    <Label htmlFor="inq-birth">تاریخ تولد</Label>
                    <BirthdayPicker
                      id="inq-birth"
                      value={birthDate}
                      onChange={setBirthDate}
                    />
                  </div>
                  {!hasPhone ? (
                    <div>
                      <Label htmlFor="inq-identity-phone">شماره موبایل</Label>
                      <Input
                        id="inq-identity-phone"
                        dir="ltr"
                        inputMode="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="09123456789"
                      />
                      <p className="mt-2 rounded-lg bg-warning/10 px-2 py-1.5 text-xs text-warning">
                        شماره موبایل باید متعلق به کد ملی باشد.
                      </p>
                    </div>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {hasPhone
                      ? "با ثبت این مورد، استعلام هویتی و شاهکار برای شماره فعلی شما به لیست پرداخت اضافه می‌شود."
                      : "با ثبت این مورد، استعلام هویتی و شاهکار برای شماره موبایلی که وارد می‌کنید به لیست پرداخت اضافه می‌شود."}
                  </p>
                </>
              ) : modal === "phone" ? (
                <div>
                  <Label htmlFor="inq-phone">شماره موبایل</Label>
                  <Input
                    id="inq-phone"
                    dir="ltr"
                    inputMode="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="09123456789"
                  />
                </div>
              ) : modal === "card" ? (
                <div>
                  <Label htmlFor="inq-card">شماره کارت (۱۶ رقم)</Label>
                  <CardNumberInput
                    id="inq-card"
                    value={cardNumber}
                    onChange={setCardNumber}
                  />
                </div>
              ) : (
                <div>
                  <Label htmlFor="inq-license">کد رهگیری مجوز شغلی</Label>
                  <Input
                    id="inq-license"
                    dir="ltr"
                    value={trackingCode}
                    onChange={(event) => setTrackingCode(event.target.value)}
                    placeholder="کد رهگیری پروانه کسب"
                  />
                  <p className="mt-2 text-xs text-muted-foreground">
                    پس از پرداخت و تایید، تیک آبی کاربری فعال و امکان افزودن
                    گواهی به کسب‌وکار فراهم می‌شود.
                  </p>
                </div>
              )}
              <Button
                className="w-full"
                disabled={busy || !canSubmit}
                onClick={() => void submitModal()}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                افزودن به لیست پرداخت
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={busy}
        title="تایید حذف استعلام"
        description={
          deleteTarget
            ? "این استعلام در انتظار پرداخت حذف شود؟ این عملیات قابل بازگشت نیست."
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void removePending()}
      />
    </PanelLayout>
  );
}

export default function MyInquiriesPage() {
  return <MyInquiries />;
}
