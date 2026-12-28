"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Fingerprint,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PasskeyActivationDialog } from "@/components/auth/passkey-activation-dialog";
import { apiRequest, type PasskeyData } from "@/lib/api";

interface DeleteRequestResult {
  sent: boolean;
  expiresIn: number;
  attemptId: string;
  devCode?: string;
}

function formatDateTime(value: string | null): string {
  if (!value) {
    return "—";
  }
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

function describePasskey(passkey: PasskeyData): string {
  if (passkey.name?.trim()) {
    return passkey.name;
  }
  return passkey.deviceType === "multiDevice"
    ? "کلید عبور همگام‌شده"
    : "کلید عبور این دستگاه";
}

export function PasskeysCard() {
  const [passkeys, setPasskeys] = useState<PasskeyData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [activationOpen, setActivationOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PasskeyData | null>(null);
  const [deleteStep, setDeleteStep] = useState<"idle" | "code" | "deleting">(
    "idle",
  );
  const [deleteAttemptId, setDeleteAttemptId] = useState("");
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteDevCode, setDeleteDevCode] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteSending, setDeleteSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPasskeys(await apiRequest<PasskeyData[]>("/users/me/passkeys"));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openDelete(passkey: PasskeyData) {
    setDeleteTarget(passkey);
    setDeleteStep("idle");
    setDeleteAttemptId("");
    setDeleteCode("");
    setDeleteDevCode(null);
    setDeleteError("");
  }

  function closeDelete() {
    setDeleteTarget(null);
    setDeleteStep("idle");
    setDeleteAttemptId("");
    setDeleteCode("");
    setDeleteDevCode(null);
    setDeleteError("");
  }

  async function requestDeleteCode() {
    if (!deleteTarget || deleteSending) {
      return;
    }
    setDeleteSending(true);
    setDeleteError("");
    try {
      const result = await apiRequest<DeleteRequestResult>(
        `/users/me/passkeys/${deleteTarget.id}/delete/request`,
        { method: "POST", body: "{}" },
      );
      setDeleteAttemptId(result.attemptId);
      setDeleteDevCode(result.devCode ?? null);
      setDeleteCode("");
      setDeleteStep("code");
    } catch (caught) {
      setDeleteError((caught as Error).message);
    } finally {
      setDeleteSending(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteStep === "deleting") {
      return;
    }
    if (!/^\d{5}$/.test(deleteCode)) {
      setDeleteError("کد تأیید باید ۵ رقم باشد");
      return;
    }
    setDeleteStep("deleting");
    setDeleteError("");
    try {
      await apiRequest(`/users/me/passkeys/${deleteTarget.id}`, {
        method: "DELETE",
        body: JSON.stringify({
          attemptId: deleteAttemptId,
          code: deleteCode,
        }),
      });
      setPasskeys((current) =>
        current.filter((item) => item.id !== deleteTarget.id),
      );
      closeDelete();
      setMessage("کلید عبور حذف شد. ورود با پیامک همچنان در دسترس است.");
    } catch (caught) {
      setDeleteError((caught as Error).message);
      setDeleteStep("code");
    }
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <Fingerprint className="size-4" strokeWidth={1.75} />
          کلیدهای عبور (Passkey)
        </CardTitle>
        <Button
          size="sm"
          onClick={() => {
            setMessage("");
            setActivationOpen(true);
          }}
        >
          <Plus className="size-4" />
          افزودن کلید عبور
        </Button>
      </CardHeader>
      <CardContent>
        <p className="mb-4 rounded-xl bg-muted px-3 py-2 text-xs leading-6 text-muted-foreground">
          ورود با پیامک همچنان فعال است. تا زمانی که پیامک به‌عنوان روش جایگزین
          باقی است، امنیت کل حساب به امنیت همان مسیر هم وابسته است.
        </p>

        {error ? (
          <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="mb-3 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
            {message}
          </p>
        ) : null}

        {loading ? (
          <div className="flex justify-center py-8 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : passkeys.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            هنوز کلید عبوری ثبت نشده است.
          </p>
        ) : (
          <ul className="space-y-3">
            {passkeys.map((passkey) => (
              <li
                key={passkey.id}
                className="rounded-xl border border-border p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="rounded-lg bg-accent p-2 text-accent-foreground">
                      <KeyRound className="size-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        <span className="truncate">
                          {describePasskey(passkey)}
                        </span>
                        {passkey.backedUp ? (
                          <Badge variant="success">همگام‌شده</Badge>
                        ) : null}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        ثبت: {formatDateTime(passkey.createdAt)}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        آخرین استفاده: {formatDateTime(passkey.lastUsedAt)}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive"
                    onClick={() => openDelete(passkey)}
                  >
                    <Trash2 className="size-4" />
                    حذف
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-4 flex items-start gap-2 rounded-xl bg-accent/50 px-3 py-2 text-xs leading-6 text-accent-foreground">
          <ShieldCheck className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
          اگر از گوشی قرضی یا دستگاه عمومی استفاده می‌کنید، روی آن کلید عبور
          نسازید.
        </p>
      </CardContent>

      <PasskeyActivationDialog
        open={activationOpen}
        onClose={() => setActivationOpen(false)}
        onSuccess={() => {
          setMessage("کلید عبور با موفقیت ثبت شد.");
          void load();
        }}
      />

      {deleteTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="passkey-delete-title"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-lg rounded-2xl border border-border bg-background p-5 shadow-2xl">
            <h2 id="passkey-delete-title" className="text-base font-bold">
              حذف کلید عبور
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              «{describePasskey(deleteTarget)}» حذف شود؟ برای تأیید، کد پیامکی
              تازه به شمارهٔ تأییدشدهٔ حساب ارسال می‌شود.
            </p>

            {deleteStep === "idle" ? (
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={closeDelete}>
                  انصراف
                </Button>
                <Button
                  variant="danger"
                  loading={deleteSending}
                  onClick={() => void requestDeleteCode()}
                >
                  ارسال کد تأیید
                </Button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div>
                  <Label htmlFor="passkey-delete-code">کد تأیید</Label>
                  <Input
                    id="passkey-delete-code"
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={5}
                    placeholder="-----"
                    value={deleteCode}
                    onChange={(event) =>
                      setDeleteCode(
                        event.target.value.replace(/\D/g, "").slice(0, 5),
                      )
                    }
                    className="text-center text-lg tracking-widest"
                  />
                </div>
                {deleteDevCode ? (
                  <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                    کد آزمایشی (محیط توسعه):{" "}
                    <span dir="ltr">{deleteDevCode}</span>
                  </p>
                ) : null}
                {deleteError ? (
                  <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {deleteError}
                  </p>
                ) : null}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="ghost" onClick={closeDelete}>
                    انصراف
                  </Button>
                  <Button
                    variant="danger"
                    loading={deleteStep === "deleting"}
                    onClick={() => void confirmDelete()}
                  >
                    تأیید و حذف
                  </Button>
                </div>
              </div>
            )}
            {deleteStep === "idle" && deleteError ? (
              <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {deleteError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
