"use client";

import { CreditCard, CircleCheck, CircleAlert } from "lucide-react";
import {
  detectCardBank,
  digitsOnly,
  formatCardNumber,
  isValidCardNumber,
} from "@/lib/card-number";
import { BankLogo } from "@/lib/bank-logos";
import { cn } from "@/lib/utils";

export function CardNumberInput({
  id,
  value,
  onChange,
  disabled,
  placeholder = "۰۰۰۰ ۰۰۰۰ ۰۰۰۰ ۰۰۰۰",
  className,
}: {
  id?: string;
  value: string;
  onChange: (digits: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const digits = digitsOnly(value).slice(0, 16);
  const bank = detectCardBank(digits);
  const complete = digits.length === 16;
  const valid = complete && isValidCardNumber(digits);

  return (
    <div className={cn("space-y-2", className)}>
      <div
        className={cn(
          "flex items-center gap-2 rounded-xl border bg-card px-3 transition-colors focus-within:ring-2 focus-within:ring-brand/30",
          complete && !valid
            ? "border-destructive"
            : "border-border focus-within:border-brand",
        )}
      >
        <CreditCard
          className="size-5 shrink-0 text-muted-foreground"
          strokeWidth={1.75}
        />
        <input
          id={id}
          dir="ltr"
          inputMode="numeric"
          autoComplete="cc-number"
          value={formatCardNumber(digits)}
          onChange={(event) => onChange(digitsOnly(event.target.value).slice(0, 16))}
          placeholder={placeholder}
          disabled={disabled}
          className="h-11 w-full bg-transparent text-start font-mono text-base tracking-wider outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
      {digits.length >= 6 ? (
        <p
          className={cn(
            "flex items-center gap-1.5 text-xs",
            complete && !valid ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {complete && !valid ? (
            <>
              <CircleAlert className="size-3.5" />
              شماره کارت نامعتبر است.
            </>
          ) : valid ? (
            <>
              <CircleCheck className="size-3.5 text-success" />
              <BankLogo bank={bank} className="size-4 shrink-0" />
              {bank ?? "کارت معتبر"}
            </>
          ) : (
            <>
              <BankLogo bank={bank} className="size-4 shrink-0" />
              {bank ?? "بانک این کارت شناخته نشد"}
            </>
          )}
        </p>
      ) : null}
    </div>
  );
}
