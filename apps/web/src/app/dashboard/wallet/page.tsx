"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Wallet as WalletIcon } from "lucide-react";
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
  type WalletOverviewData,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { formatToman } from "@/lib/utils";

const TRANSACTIONS_PAGE_SIZE = 10;
const LATEST_TRANSACTIONS_LIMIT = 5;

export default function WalletPage() {
  const { user, loading } = useCurrentUser();
  const [tab, setTab] = useState<"wallet" | "transactions">("wallet");
  const [overview, setOverview] = useState<WalletOverviewData | null>(null);
  const [transactions, setTransactions] =
    useState<PaginatedWalletTransactions | null>(null);
  const [transactionsPage, setTransactionsPage] = useState(1);
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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

  if (loading || !user) {
    return <PageLoader />;
  }

  const wallet = overview?.wallet;
  const settings = overview?.settings;
  const active = overview?.effectiveActive ?? false;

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
                کیف پول در حال حاضر غیرفعال است؛ برای فعال‌سازی با پشتیبانی تماس
                بگیرید.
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
