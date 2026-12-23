"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  apiRequest,
  type MyInquiriesOverview,
  type VerifiedBankAccountData,
  type VerifiedContactData,
} from "@/lib/api";
import { Label, Select } from "@/components/ui/input";

function useOverview() {
  const [overview, setOverview] = useState<MyInquiriesOverview | null>(null);
  useEffect(() => {
    let cancelled = false;
    apiRequest<MyInquiriesOverview>("/me/inquiries")
      .then((data) => {
        if (!cancelled) setOverview(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return overview;
}

function AddNewLink({ label }: { label: string }) {
  return (
    <Link
      href="/dashboard/inquiries"
      className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline"
    >
      <Plus className="size-3.5" />
      {label}
    </Link>
  );
}

export function VerifiedBankSelect({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (account: VerifiedBankAccountData | null) => void;
}) {
  const overview = useOverview();
  return (
    <div>
      <Label htmlFor="verified-bank">کارت بانکی تاییدشده</Label>
      <Select
        id="verified-bank"
        value={value}
        onChange={(event) => {
          const account =
            overview?.bankAccounts.find(
              (row) => row.id === event.target.value,
            ) ?? null;
          onSelect(account);
        }}
      >
        <option value="">انتخاب از کارت‌های تاییدشده…</option>
        {(overview?.bankAccounts ?? []).map((account) => (
          <option key={account.id} value={account.id}>
            {account.cardNumber}
            {account.bankName ? ` — ${account.bankName}` : ""}
          </option>
        ))}
      </Select>
      {overview && overview.bankAccounts.length === 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">
          هنوز کارت تاییدشده‌ای ندارید.
        </p>
      ) : null}
      <AddNewLink label="افزودن کارت جدید (استعلام و پرداخت)" />
    </div>
  );
}

export function VerifiedPhoneSelect({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (contact: VerifiedContactData | null) => void;
}) {
  const overview = useOverview();
  return (
    <div>
      <Label htmlFor="verified-phone">شماره تماس تاییدشده</Label>
      <Select
        id="verified-phone"
        value={value}
        onChange={(event) => {
          const contact =
            overview?.contacts.find(
              (row) => row.id === event.target.value,
            ) ?? null;
          onSelect(contact);
        }}
      >
        <option value="">انتخاب از شماره‌های تاییدشده…</option>
        {(overview?.contacts ?? []).map((contact) => (
          <option key={contact.id} value={contact.id}>
            {contact.phone}
          </option>
        ))}
      </Select>
      {overview && overview.contacts.length === 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">
          هنوز شماره تاییدشده‌ای ندارید.
        </p>
      ) : null}
      <AddNewLink label="افزودن شماره جدید (استعلام و پرداخت)" />
    </div>
  );
}
