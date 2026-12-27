"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Minus, Plus, Search, Wallet as WalletIcon, X } from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { WalletTransactionsTable } from "@/components/wallet/wallet-transactions-table";
import {
  apiRequest,
  type AdminWalletListData,
  type AdminWalletRowData,
  type PaginatedWalletTransactions,
  type WalletSettingsData,
} from "@/lib/api";
import { fa, formatToman } from "@/lib/utils";

const TRANSACTIONS_PAGE_SIZE = 5;

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminWallets() {
  const [tab, setTab] = useState<"wallets" | "transactions" | "settings">(
    "wallets",
  );
  const [wallets, setWallets] = useState<AdminWalletListData | null>(null);
  const [transactions, setTransactions] =
    useState<PaginatedWalletTransactions | null>(null);
  const [transactionsPage, setTransactionsPage] = useState(1);
  const [settings, setSettings] = useState<WalletSettingsData | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [adjust, setAdjust] = useState<{
    wallet: AdminWalletRowData;
    mode: "credit" | "debit";
    amount: string;
    description: string;
  } | null>(null);
  const [settingsForm, setSettingsForm] = useState({
    isEnabled: true,
    minTopup: "10000",
    maxTopup: "50000000",
    maxBalance: "100000000",
  });

  const loadWallets = useCallback(async (term = "") => {
    setLoading(true);
    setError("");
    try {
      const query = term ? `?search=${encodeURIComponent(term)}` : "";
      const data = await apiRequest<AdminWalletListData>(
        `/admin/wallet/wallets${query}`,
      );
      setWallets(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<PaginatedWalletTransactions>(
        `/admin/wallet/transactions?page=${transactionsPage}&pageSize=${TRANSACTIONS_PAGE_SIZE}`,
      );
      setTransactions(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [transactionsPage]);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<WalletSettingsData>("/admin/wallet/settings");
      setSettings(data);
      setSettingsForm({
        isEnabled: data.isEnabled,
        minTopup: String(data.minTopup),
        maxTopup: String(data.maxTopup),
        maxBalance: String(data.maxBalance),
      });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "wallets") {
      void loadWallets(search);
    } else if (tab === "transactions") {
      void loadTransactions();
    } else {
      void loadSettings();
    }
  }, [tab, loadWallets, loadTransactions, loadSettings, search]);

  async function toggleActive(row: AdminWalletRowData) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/wallet/wallets/${row.userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      setWallets((current) =>
        current
          ? {
              ...current,
              items: current.items.map((item) =>
                item.userId === row.userId
                  ? { ...item, isActive: !item.isActive }
                  : item,
              ),
            }
          : current,
      );
      setNotice("وضعیت کیف پول به‌روزرسانی شد.");
    } catch (caught) {
      setError((caught as Error).message);
    }
  }

  async function submitAdjust() {
    if (!adjust) {
      return;
    }
    const amount = Number(adjust.amount);
    if (!Number.isInteger(amount) || amount <= 0) {
      setError("مبلغ را به‌درستی وارد کنید");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/admin/wallet/wallets/${adjust.wallet.userId}/${adjust.mode}`,
        {
          method: "POST",
          body: JSON.stringify({
            amount,
            description: adjust.description.trim() || undefined,
          }),
        },
      );
      setNotice(
        adjust.mode === "credit" ? "اعتبار افزوده شد." : "اعتبار کسر شد.",
      );
      setAdjust(null);
      await loadWallets(search);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await apiRequest<WalletSettingsData>("/admin/wallet/settings", {
        method: "PATCH",
        body: JSON.stringify({
          isEnabled: settingsForm.isEnabled,
          minTopup: Number(settingsForm.minTopup) || 0,
          maxTopup: Number(settingsForm.maxTopup) || 0,
          maxBalance: Number(settingsForm.maxBalance) || 0,
        }),
      });
      setSettings(data);
      setNotice("تنظیمات کیف پول ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="کیف پول‌ها"
      subtitle="مدیریت کیف پول کاربران، تراکنش‌ها و تنظیمات سقف‌ها"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {(
          [
            { value: "wallets", label: "کیف پول‌ها" },
            { value: "transactions", label: "تراکنش‌ها" },
            { value: "settings", label: "تنظیمات" },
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

      {tab === "wallets" ? (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="جستجوی کاربر (نام، تلفن، ایمیل)"
              />
            </div>
            <Button variant="outline" onClick={() => void loadWallets(search)}>
              جستجو
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-10 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : !wallets || wallets.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              کیف پولی یافت نشد.
            </p>
          ) : (
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="p-2 text-start">کاربر</th>
                    <th className="p-2 text-start">موجودی</th>
                    <th className="p-2 text-start">تراکنش‌ها</th>
                    <th className="p-2 text-start">وضعیت</th>
                    <th className="p-2 text-start">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {wallets.items.map((row) => (
                    <tr key={row.id} className="border-b border-border/60">
                      <td data-label="کاربر" className="p-2">
                        <p className="font-medium">{row.user.fullName}</p>
                        <p dir="ltr" className="text-xs text-muted-foreground">
                          {row.user.phone ?? row.user.email ?? "—"}
                        </p>
                      </td>
                      <td data-label="موجودی" className="p-2 font-medium">
                        {formatToman(row.balance)}
                      </td>
                      <td data-label="تراکنش‌ها" className="p-2">
                        {fa(row.transactionCount)}
                      </td>
                      <td data-label="وضعیت" className="p-2">
                        <Badge variant={row.isActive ? "success" : "warning"}>
                          {row.isActive ? "فعال" : "غیرفعال"}
                        </Badge>
                      </td>
                      <td data-label="عملیات" className="p-2">
                        <div className="flex flex-wrap gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setAdjust({
                                wallet: row,
                                mode: "credit",
                                amount: "",
                                description: "",
                              })
                            }
                          >
                            <Plus className="size-3.5" />
                            افزایش
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setAdjust({
                                wallet: row,
                                mode: "debit",
                                amount: "",
                                description: "",
                              })
                            }
                          >
                            <Minus className="size-3.5" />
                            کاهش
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void toggleActive(row)}
                          >
                            {row.isActive ? "غیرفعال" : "فعال"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : tab === "transactions" ? (
        <Card className="p-5">
          {loading ? (
            <div className="flex justify-center py-10 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : !transactions || transactions.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              تراکنشی یافت نشد.
            </p>
          ) : (
            <>
              <WalletTransactionsTable items={transactions.items} showUser />
              <Pagination
                page={transactions.page}
                pageSize={transactions.pageSize}
                total={transactions.total}
                onPageChange={setTransactionsPage}
                disabled={loading}
              />
            </>
          )}
        </Card>
      ) : (
        <Card className="max-w-xl p-5">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <WalletIcon className="size-4 text-brand" />
            تنظیمات کیف پول
          </h3>
          <p className="mb-4 text-xs text-muted-foreground">
            سقف‌های واریز و موجودی برای همه کاربران اعمال می‌شود.
          </p>
          {loading ? (
            <div className="flex justify-center py-8 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={settingsForm.isEnabled}
                  onChange={(event) =>
                    setSettingsForm((current) => ({
                      ...current,
                      isEnabled: event.target.checked,
                    }))
                  }
                />
                کیف پول برای کاربران فعال باشد
              </label>
              <div>
                <Label htmlFor="w-min">حداقل مبلغ واریز (تومان)</Label>
                <Input
                  id="w-min"
                  dir="ltr"
                  inputMode="numeric"
                  value={settingsForm.minTopup}
                  onChange={(event) =>
                    setSettingsForm((current) => ({
                      ...current,
                      minTopup: event.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="w-max">حداکثر مبلغ واریز (تومان)</Label>
                <Input
                  id="w-max"
                  dir="ltr"
                  inputMode="numeric"
                  value={settingsForm.maxTopup}
                  onChange={(event) =>
                    setSettingsForm((current) => ({
                      ...current,
                      maxTopup: event.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="w-balance">سقف موجودی کیف پول (تومان)</Label>
                <Input
                  id="w-balance"
                  dir="ltr"
                  inputMode="numeric"
                  value={settingsForm.maxBalance}
                  onChange={(event) =>
                    setSettingsForm((current) => ({
                      ...current,
                      maxBalance: event.target.value,
                    }))
                  }
                />
              </div>
              <Button disabled={busy} onClick={() => void saveSettings()}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                ذخیره تنظیمات
              </Button>
              {settings ? (
                <p className="text-xs text-muted-foreground">
                  آخرین به‌روزرسانی: {formatDate(settings.updatedAt)}
                </p>
              ) : null}
            </div>
          )}
        </Card>
      )}

      {adjust ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">
                {adjust.mode === "credit" ? "افزایش اعتبار" : "کاهش اعتبار"} —{" "}
                {adjust.wallet.user.fullName}
              </h3>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setAdjust(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <Label htmlFor="adj-amount">مبلغ (تومان)</Label>
                <Input
                  id="adj-amount"
                  dir="ltr"
                  inputMode="numeric"
                  value={adjust.amount}
                  onChange={(event) =>
                    setAdjust((current) =>
                      current ? { ...current, amount: event.target.value } : current,
                    )
                  }
                />
              </div>
              <div>
                <Label htmlFor="adj-desc">توضیح (اختیاری)</Label>
                <Input
                  id="adj-desc"
                  value={adjust.description}
                  onChange={(event) =>
                    setAdjust((current) =>
                      current
                        ? { ...current, description: event.target.value }
                        : current,
                    )
                  }
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAdjust(null)}>
                  انصراف
                </Button>
                <Button disabled={busy} onClick={() => void submitAdjust()}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                  تایید
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </PanelLayout>
  );
}

export default function AdminWalletsPage() {
  return (
    <AdminGate>
      <AdminWallets />
    </AdminGate>
  );
}
