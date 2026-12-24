"use client";

import { useState } from "react";
import { CreditCard, Wallet, type LucideIcon } from "lucide-react";
import { GatewayShaparakColor } from "@persianlabs/icons/react";
import { cn, formatToman } from "@/lib/utils";

export type PaymentMethodKind = "gateway" | "wallet";

export interface PaymentMethodOption {
  id: string;
  kind: PaymentMethodKind;
  name: string;
  description?: string;
  balance?: number;
  badge?: string;
  disabled?: boolean;
  disabledReason?: string;
}

const KIND: Record<
  PaymentMethodKind,
  { icon: LucideIcon; logo?: typeof GatewayShaparakColor; hint: string }
> = {
  gateway: {
    icon: CreditCard,
    logo: GatewayShaparakColor,
    hint: "پرداخت امن از طریق درگاه بانکی",
  },
  wallet: {
    icon: Wallet,
    hint: "کسر مستقیم از موجودی کیف پول",
  },
};

export function PaymentMethods({
  methods,
  value,
  defaultValue,
  onChange,
  amount,
  name = "payment-method",
  className,
}: {
  methods: PaymentMethodOption[];
  value?: string | null;
  defaultValue?: string;
  onChange?: (id: string) => void;
  amount?: number;
  name?: string;
  className?: string;
}) {
  const [internal, setInternal] = useState(defaultValue ?? "");
  const selected = value !== undefined ? (value ?? "") : internal;

  function select(id: string) {
    if (value === undefined) {
      setInternal(id);
    }
    onChange?.(id);
  }

  return (
    <fieldset className={cn("space-y-2", className)}>
      <legend className="sr-only">روش پرداخت</legend>
      {methods.map((method) => {
        const meta = KIND[method.kind];
        const Icon = meta.icon;
        const Logo = meta.logo;
        const insufficient =
          method.kind === "wallet" &&
          method.balance !== undefined &&
          amount !== undefined &&
          method.balance < amount;
        const disabled = Boolean(method.disabled) || insufficient;
        const active = selected === method.id;
        const shortage =
          insufficient && method.balance !== undefined && amount !== undefined
            ? amount - method.balance
            : 0;
        return (
          <label
            key={method.id}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors",
              active
                ? "border-brand bg-brand/5 ring-1 ring-brand"
                : "border-border bg-card hover:bg-muted/50",
              disabled && "cursor-not-allowed opacity-60 hover:bg-card",
            )}
          >
            <input
              type="radio"
              name={name}
              value={method.id}
              checked={active}
              disabled={disabled}
              onChange={() => select(method.id)}
              className="sr-only"
            />
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              {Logo ? (
                <Logo className="size-6" />
              ) : (
                <Icon className="size-5" strokeWidth={1.75} />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-medium">{method.name}</span>
                {method.badge ? (
                  <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-medium text-brand">
                    {method.badge}
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {method.description ?? meta.hint}
              </span>
              {method.kind === "wallet" && method.balance !== undefined ? (
                <span className="mt-1 block text-xs text-muted-foreground">
                  موجودی:{" "}
                  <span className="font-medium text-foreground">
                    {formatToman(method.balance)}
                  </span>
                  {shortage > 0 ? (
                    <span className="text-destructive">
                      {" "}
                      · {formatToman(shortage)} کم دارید
                    </span>
                  ) : null}
                </span>
              ) : null}
              {disabled && method.disabledReason ? (
                <span className="mt-1 block text-xs text-destructive">
                  {method.disabledReason}
                </span>
              ) : null}
            </span>
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border",
                active ? "border-brand" : "border-border",
              )}
              aria-hidden="true"
            >
              {active ? (
                <span className="size-2.5 rounded-full bg-brand" />
              ) : null}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
