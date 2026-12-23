"use client";

import { type FormEvent, use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CreditCard, Loader2, Save } from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { VerifiedBankSelect } from "@/components/inquiries/verified-pickers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type BankCardData,
  type TuitionSettingData,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";

export default function TuitionSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [fetching, setFetching] = useState(true);
  const [savingSetting, setSavingSetting] = useState(false);
  const [savingCard, setSavingCard] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [setting, setSetting] = useState({
    monthlyAmount: "",
    dueDay: "1",
    description: "",
  });
  const [card, setCard] = useState({
    bankName: "",
    cardNumber: "",
    accountHolder: "",
    iban: "",
  });
  const [existingCard, setExistingCard] = useState<BankCardData | null>(null);
  const [selectedBankId, setSelectedBankId] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      apiRequest<TuitionSettingData>(
        `/businesses/mine/${id}/tuition/settings`,
      ),
      apiRequest<BankCardData | null>(`/businesses/mine/${id}/tuition/card`),
    ])
      .then(([data, bankCard]) => {
        if (cancelled) return;
        setSetting({
          monthlyAmount: data.monthlyAmount ? String(data.monthlyAmount) : "",
          dueDay: String(data.dueDay ?? 1),
          description: data.description ?? "",
        });
        setExistingCard(bankCard);
        if (bankCard) {
          setCard({
            bankName: bankCard.bankName,
            cardNumber: "",
            accountHolder: bankCard.accountHolder,
            iban: bankCard.iban ?? "",
          });
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError((caught as Error).message);
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  async function saveSetting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingSetting(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/businesses/mine/${id}/tuition/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          monthlyAmount: Number(setting.monthlyAmount || 0),
          dueDay: Number(setting.dueDay || 1),
          description: setting.description,
        }),
      });
      setNotice("تنظیمات شهریه ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSavingSetting(false);
    }
  }

  async function saveCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingCard(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<BankCardData>(
        `/businesses/mine/${id}/tuition/card`,
        {
          method: "PUT",
          body: JSON.stringify({
            bankName: card.bankName,
            cardNumber: card.cardNumber,
            accountHolder: card.accountHolder,
            ...(card.iban.trim() ? { iban: card.iban.trim() } : {}),
          }),
        },
      );
      setExistingCard(result);
      setCard((current) => ({ ...current, cardNumber: "" }));
      setNotice("کارت بانکی برای واریز شهریه ثبت شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSavingCard(false);
    }
  }

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="تنظیمات شهریه"
      subtitle="مبلغ ماهانه، روز سررسید و کارت واریز"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <div className="mb-4">
        <Link
          href={`/business/${id}/tuition`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          بازگشت به مدیریت شهریه
        </Link>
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>تنظیمات شهریه ماهانه</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSetting} className="space-y-4">
              <div>
                <Label htmlFor="monthlyAmount">مبلغ ماهانه (تومان)</Label>
                <Input
                  id="monthlyAmount"
                  dir="ltr"
                  inputMode="numeric"
                  value={setting.monthlyAmount}
                  onChange={(event) =>
                    setSetting({
                      ...setting,
                      monthlyAmount: event.target.value.replace(/\D/g, ""),
                    })
                  }
                  placeholder="500000"
                />
              </div>
              <div>
                <Label htmlFor="dueDay">روز سررسید (۱ تا ۳۱)</Label>
                <Input
                  id="dueDay"
                  dir="ltr"
                  inputMode="numeric"
                  value={setting.dueDay}
                  onChange={(event) =>
                    setSetting({
                      ...setting,
                      dueDay: event.target.value.replace(/\D/g, "").slice(0, 2),
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="description">توضیحات</Label>
                <Textarea
                  id="description"
                  rows={3}
                  value={setting.description}
                  onChange={(event) =>
                    setSetting({ ...setting, description: event.target.value })
                  }
                  placeholder="مثال: شهریه ماهانه کلاس‌های تکواندو"
                />
              </div>
              <Button type="submit" disabled={savingSetting}>
                {savingSetting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                ذخیره تنظیمات
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>کارت بانکی واریز شهریه</CardTitle>
          </CardHeader>
          <CardContent>
            {existingCard ? (
              <div className="mb-4 rounded-xl bg-muted px-3 py-2 text-sm">
                <p className="font-medium">{existingCard.bankName}</p>
                <p dir="ltr" className="text-muted-foreground">
                  {existingCard.cardNumber}
                </p>
                <p className="text-xs text-muted-foreground">
                  به نام {existingCard.accountHolder}
                </p>
              </div>
            ) : null}
            <form onSubmit={saveCard} className="space-y-4">
              <VerifiedBankSelect
                value={selectedBankId}
                onSelect={(account) => {
                  setSelectedBankId(account?.id ?? "");
                  if (account) {
                    setCard({
                      bankName: account.bankName ?? "",
                      cardNumber: account.cardNumber,
                      accountHolder: account.accountHolder ?? "",
                      iban: account.iban ?? "",
                    });
                  }
                }}
              />
              <p className="text-xs text-muted-foreground">
                توصیه می‌شود فقط از کارت‌های تاییدشده در «استعلامی‌های من»
                استفاده کنید. برای کارت جدید، ابتدا آن را در آن بخش استعلام و
                تایید کنید.
              </p>
              <div>
                <Label htmlFor="bankName">نام بانک</Label>
                <Input
                  id="bankName"
                  value={card.bankName}
                  onChange={(event) =>
                    setCard({ ...card, bankName: event.target.value })
                  }
                  placeholder="مثال: بانک ملت"
                  required
                />
              </div>
              <div>
                <Label htmlFor="cardNumber">شماره کارت (۱۶ رقم)</Label>
                <Input
                  id="cardNumber"
                  dir="ltr"
                  inputMode="numeric"
                  value={card.cardNumber}
                  onChange={(event) =>
                    setCard({
                      ...card,
                      cardNumber: event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 16),
                    })
                  }
                  placeholder="6104337812345678"
                  required
                />
              </div>
              <div>
                <Label htmlFor="accountHolder">نام صاحب حساب</Label>
                <Input
                  id="accountHolder"
                  value={card.accountHolder}
                  onChange={(event) =>
                    setCard({ ...card, accountHolder: event.target.value })
                  }
                  placeholder="نام و نام خانوادگی"
                  required
                />
              </div>
              <div>
                <Label htmlFor="iban">شماره شبا (اختیاری)</Label>
                <Input
                  id="iban"
                  dir="ltr"
                  value={card.iban}
                  onChange={(event) =>
                    setCard({ ...card, iban: event.target.value })
                  }
                  placeholder="IR000000000000000000000000"
                />
              </div>
              <Button type="submit" disabled={savingCard}>
                {savingCard ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CreditCard className="size-4" />
                )}
                ثبت کارت بانکی
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </PanelLayout>
  );
}
