"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { Button } from "./button";
import { Input, Label } from "./input";

const CONFIRM_WORD = "delete";

export function ConfirmDeleteDialog({
  open,
  title = "تایید حذف",
  description,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title?: string;
  description?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (open) {
      setValue("");
    }
  }, [open]);

  if (!open) {
    return null;
  }

  const confirmed = value.trim().toLowerCase() === CONFIRM_WORD;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-xl bg-destructive/10 p-2 text-destructive">
              <AlertTriangle className="size-5" />
            </span>
            <h3 className="font-semibold">{title}</h3>
          </div>
          <button
            type="button"
            aria-label="بستن"
            disabled={busy}
            onClick={onCancel}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <p className="text-sm leading-6 text-muted-foreground">
          {description ?? "این عملیات قابل بازگشت نیست."}
        </p>
        <p className="mt-2 text-sm text-foreground">
          برای تایید، عبارت{" "}
          <span dir="ltr" className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
            {CONFIRM_WORD}
          </span>{" "}
          را در کادر زیر بنویسید.
        </p>

        <div className="mt-3">
          <Label htmlFor="confirm-delete-input">تایید حذف</Label>
          <Input
            id="confirm-delete-input"
            dir="ltr"
            autoFocus
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={CONFIRM_WORD}
          />
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            انصراف
          </Button>
          <Button
            variant="danger"
            disabled={!confirmed || busy}
            onClick={onConfirm}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" />
            )}
            حذف
          </Button>
        </div>
      </div>
    </div>
  );
}
