"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  Wallet as WalletIcon,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import { Pagination } from "@/components/ui/pagination";
import { WalletTransactionsTable } from "@/components/wallet/wallet-transactions-table";
import {
  apiRequest,
  type PaginatedWalletTransactions,
  type TransferRecipientData,
  type WalletOverviewData,
  type WalletTransferLookupData,
  type WalletTransferResult,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { formatToman } from "@/lib/utils";

const TRANSACTIONS_PAGE_SIZE = 10;
const LATEST_TRANSACTIONS_LIMIT = 5;

export default function WalletPage() {
  const { user, loading } = useCurrentUser();
  const [tab, setTab] = useState<"wallet" | "transfer" | "transactions">(
    "wallet",
  );
  const [overview, setOverview] = useState<WalletOverviewData | null>(null);
  const [transactions, setTransactions] =
    useState<PaginatedWalletTransactions | null>(null);
  const [transactionsPage, setTransactionsPage] = useState(1);
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [lookupNationalId, setLookupNationalId] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [recipient, setRecipient] = useState<TransferRecipientData | null>(
    null,
  );
  const [transferAmount, setTransferAmount] = useState("");
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferError, setTransferError] = useState("");
  const [transferNotice, setTransferNotice] = useState("");

  const loadOverview = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const data = await apiRequest<WalletOverviewData>("/me/wallet");
      setOverview(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const data = await apiRequest<PaginatedWalletTransactions>(
        `/me/wallet/transactions?page=${transactionsPage}&pageSize=${TRANSACTIONS_PAGE_SIZE}`,
      );
      setTransactions(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, [transactionsPage]);

  useEffect(() => {
    if (!user) {
      return;
    }
    void loadOverview();
  }, [user, loadOverview]);

  useEffect(() => {
    if (tab === "transactions" && user) {
      void loadTransactions();
    }
  }, [tab, user, loadTransactions]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const topup = params.get("topup");
    if (!topup) {
      return;
    }
    if (topup === "success") {
      setNotice("افزایش اعتبار با موفقیت انجام شد.");
      void loadOverview();
    } else if (topup === "failed") {
      setError("پرداخت ناموفق بود یا لغو شد.");
    }
    window.history.replaceState({}, "", window.location.pathname);
  }, [loadOverview]);

  async function topup() {
    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) {
      setError("مبلغ واریز را به‌درستی وارد کنید");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ paymentUrl: string }>(
        "/me/wallet/topup",
        {
          method: "POST",
          body: JSON.stringify({ amount: value }),
        },
      );
      window.location.assign(result.paymentUrl);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function lookupRecipient() {
    const nationalId = lookupNationalId.replace(/[^\d]/g, "");
    if (nationalId.length !== 10) {
      setTransferError("کد ملی باید ۱۰ رقم باشد");
      return;
    }
    setLookupBusy(true);
    setTransferError("");
    setTransferNotice("");
    setRecipient(null);
    try {
      const result = await apiRequest<WalletTransferLookupData>(
        `/me/wallet/transfer/lookup?nationalId=${encodeURIComponent(nationalId)}`,
      );
      setRecipient(result.recipient);
    } catch (caught) {
      setTransferError((caught as Error).message);
    } finally {
      setLookupBusy(false);
    }
  }

  async function submitTransfer() {
    if (!recipient) {
      setTransferError("ابتدا هویت دریافت‌کننده را بررسی کنید");
      return;
    }
    const value = Number(transferAmount);
    const minTransfer = overview?.minTransfer ?? 1000;
    if (!Number.isInteger(value) || value < minTransfer) {
      setTransferError(
        `حداقل مبلغ انتقال ${formatToman(minTransfer)} است`,
      );
      return;
    }
    setTransferBusy(true);
    setTransferError("");
    setTransferNotice("");
    try {
      const result = await apiRequest<WalletTransferResult>(
        "/me/wallet/transfer",
        {
          method: "POST",
          body: JSON.stringify({
            nationalId: recipient.nationalId,
            amount: value,
            expectedFullName: recipient.fullName,
            idempotencyKey:
              typeof crypto !== "undefined" && "randomUUID" in crypto
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random()}`,
          }),
        },
      );
      setTransferNotice(
        `${formatToman(result.amount)} با موفقیت به ${result.recipient.fullName} منتقل شد.`,
      );
      setRecipient(null);
      setLookupNationalId("");
      setTransferAmount("");
      void loadOverview();
    } catch (caught) {
      setTransferError((caught as Error).message);
    } finally {
      setTransferBusy(false);
    }
  }

  if (loading || !user) {
    return <PageLoader />;
  }

  const wallet = overview?.wallet;
  const settings = overview?.settings;
  const active = overview?.effectiveActive ?? false;
  const identityVerified =
    overview?.identityVerified ?? Boolean(user.identityVerifiedAt);

  return (
    <PanelLayout
      variant="user"
      title="کیف پول"
      subtitle="مدیریت اعتبار، مشاهده تراکنش‌ها و افزایش موجودی"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      <div className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {(
          [
            { value: "wallet", label: "کیف پول" },
            { value: "transfer", label: "انتقال اعتبار" },
            { value: "transactions", label: "تراکنش‌ها" },
          ] as const
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => {
              setTab(item.value);
              if (item.value === "transactions") {
                setTransactionsPage(1);
              }
            }}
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

      {fetching && !overview ? (
        <PageLoader />
      ) : tab === "wallet" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <span className="rounded-xl bg-brand/10 p-2 text-brand">
                <WalletIcon className="size-5" />
              </span>
              <Badge variant={active ? "success" : "warning"}>
                {active ? "فعال" : "غیرفعال"}
              </Badge>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">موجودی فعلی</p>
            <p className="mt-1 text-2xl font-bold">
              {formatToman(wallet?.balance ?? 0)}
            </p>
            {settings ? (
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <p>
                  حداقل واریز: {formatToman(settings.minTopup)} · حداکثر واریز:{" "}
                  {formatToman(settings.maxTopup)}
                </p>
                <p>سقف موجودی: {formatToman(settings.maxBalance)}</p>
              </div>
            ) : null}
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold">افزایش اعتبار</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              مبلغ موردنظر را وارد کنید و از طریق درگاه پرداخت، کیف پول را شارژ
              کنید.
            </p>
            <div className="mt-3">
              <Label htmlFor="wallet-amount">مبلغ (تومان)</Label>
              <Input
                id="wallet-amount"
                dir="ltr"
                inputMode="numeric"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder={settings ? String(settings.minTopup) : "10000"}
                disabled={!active}
              />
            </div>
            <Button
              className="mt-3 w-full"
              disabled={!active || busy}
              onClick={() => void topup()}
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              پرداخت و شارژ
            </Button>
            {!active ? (
              <p className="mt-2 text-xs text-destructive">
                {!identityVerified ? (
                  <>
                    کیف پول پس از تأیید کد ملی فعال می‌شود.{" "}
                    <Link
                      href="/dashboard/inquiries"
                      className="font-medium text-brand hover:underline"
                    >
                      تکمیل احراز هویت
                    </Link>
                  </>
                ) : (
                  "کیف پول در حال حاضر غیرفعال است؛ برای فعال‌سازی با پشتیبانی تماس بگیرید."
                )}
              </p>
            ) : null}
          </Card>

          <Card className="p-5 lg:col-span-2">
            <h3 className="mb-2 text-sm font-semibold">آخرین تراکنش‌ها</h3>
            {overview && overview.transactions.length > 0 ? (
              <WalletTransactionsTable
                items={overview.transactions.slice(
                  0,
                  LATEST_TRANSACTIONS_LIMIT,
                )}
              />
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                هنوز تراکنشی ثبت نشده است.
              </p>
            )}
          </Card>
        </div>
      ) : tab === "transfer" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-brand/10 p-2 text-brand">
                <ArrowLeftRight className="size-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold">انتقال اعتبار به کاربر دیگر</h3>
                <p className="text-xs text-muted-foreground">
                  انتقال بر اساس کد ملی و پس از تأیید هویت دریافت‌کننده انجام
                  می‌شود.
                </p>
              </div>
            </div>
            {!identityVerified ? (
              <p className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                برای انتقال اعتبار ابتدا باید احراز هویت (تأیید کد ملی) شما
                تکمیل شده باشد.{" "}
                <Link
                  href="/dashboard/inquiries"
                  className="font-medium text-brand hover:underline"
                >
                  تکمیل احراز هویت
                </Link>
              </p>
            ) : !active ? (
              <p className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                کیف پول شما در حال حاضر غیرفعال است.
              </p>
            ) : null}
            <div className="mt-4">
              <Label htmlFor="transfer-national-id">کد ملی دریافت‌کننده</Label>
              <Input
                id="transfer-national-id"
                dir="ltr"
                inputMode="numeric"
                placeholder="0012345678"
                value={lookupNationalId}
                onChange={(event) => {
                  setLookupNationalId(
                    event.target.value.replace(/[^\d]/g, "").slice(0, 10),
                  );
                  setRecipient(null);
                  setTransferError("");
                }}
                disabled={!active}
              />
            </div>
            <Button
              className="mt-3 w-full"
              variant="outline"
              disabled={!active || lookupBusy || lookupNationalId.length !== 10}
              onClick={() => void lookupRecipient()}
            >
              {lookupBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Search className="size-4" />
              )}
              بررسی هویت دریافت‌کننده
            </Button>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold">تأیید و انتقال</h3>
            {recipient ? (
              <>
                <div className="mt-3 rounded-xl border border-brand/40 bg-brand/5 p-3 text-sm">
                  <div className="flex items-center gap-2 text-brand">
                    <CheckCircle2 className="size-4" />
                    <span className="font-medium">هویت دریافت‌کننده</span>
                  </div>
                  <p className="mt-2 font-semibold">{recipient.fullName}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    کد ملی: <span dir="ltr">{recipient.nationalId}</span>
                    {recipient.phoneMasked ? (
                      <>
                        {" "}
                        · موبایل:{" "}
                        <span dir="ltr">{recipient.phoneMasked}</span>
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="mt-3">
                  <Label htmlFor="transfer-amount">مبلغ انتقال (تومان)</Label>
                  <Input
                    id="transfer-amount"
                    dir="ltr"
                    inputMode="numeric"
                    placeholder={String(overview?.minTransfer ?? 1000)}
                    value={transferAmount}
                    onChange={(event) =>
                      setTransferAmount(
                        event.target.value.replace(/[^\d]/g, ""),
                      )
                    }
                    disabled={transferBusy}
                  />
                </div>
                <Button
                  className="mt-3 w-full"
                  disabled={transferBusy || !transferAmount}
                  onClick={() => void submitTransfer()}
                >
                  {transferBusy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ArrowLeftRight className="size-4" />
                  )}
                  تأیید و انتقال
                </Button>
                <p className="mt-2 text-xs text-muted-foreground">
                  با زدن این دکمه، مبلغ از کیف پول شما کسر و به کیف پول{" "}
                  {recipient.fullName} اضافه می‌شود.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                ابتدا کد ملی دریافت‌کننده را وارد و هویت او را بررسی کنید تا
                نام و اطلاعات تأییدشده نمایش داده شود.
              </p>
            )}
            {transferError ? (
              <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {transferError}
              </p>
            ) : null}
            {transferNotice ? (
              <p className="mt-3 rounded-xl bg-success/10 px-3 py-2 text-xs text-success">
                {transferNotice}
              </p>
            ) : null}
          </Card>
        </div>
      ) : fetching ? (
        <PageLoader />
      ) : (
        <Card className="p-5">
          {transactions && transactions.items.length > 0 ? (
            <>
              <WalletTransactionsTable items={transactions.items} />
              <Pagination
                page={transactions.page}
                pageSize={transactions.pageSize}
                total={transactions.total}
                onPageChange={setTransactionsPage}
                disabled={fetching}
              />
            </>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              هنوز تراکنشی ثبت نشده است.
            </p>
          )}
        </Card>
      )}
    </PanelLayout>
  );
}
