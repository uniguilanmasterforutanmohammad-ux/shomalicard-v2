"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import {
  browserSupportsWebAuthn,
  startAuthentication,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import { CheckCircle2, Fingerprint, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api";

type Status = "idle" | "working" | "success" | "error";

export default function LoginHandoffPage() {
  const params = useParams<{ handoffId: string }>();
  const handoffId = params?.handoffId ?? "";
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function approve() {
    if (!handoffId || status === "working") {
      return;
    }
    setError("");
    if (!browserSupportsWebAuthn()) {
      setError(
        "این مرورگر از کلید عبور پشتیبانی نمی‌کند. از Chrome اندروید یا Safari آیفون استفاده کنید.",
      );
      setStatus("error");
      return;
    }
    setStatus("working");
    try {
      const optionsResult = await apiRequest<{
        options: PublicKeyCredentialRequestOptionsJSON;
      }>(
        `/auth/passkey/handoff/${encodeURIComponent(handoffId)}/options`,
        { method: "POST", body: "{}" },
      );
      const response = await startAuthentication({
        optionsJSON: optionsResult.options,
      });
      await apiRequest<{ ok: boolean }>(
        `/auth/passkey/handoff/${encodeURIComponent(handoffId)}/verify`,
        { method: "POST", body: JSON.stringify({ response }) },
      );
      setStatus("success");
    } catch (caught) {
      if (
        caught instanceof Error &&
        (caught.name === "NotAllowedError" || caught.name === "AbortError")
      ) {
        setError("تأیید کلید عبور لغو شد. می‌توانید دوباره تلاش کنید.");
      } else {
        setError((caught as Error).message || "تأیید ورود ناموفق بود");
      }
      setStatus("error");
    }
  }

  return (
    <AuthShell
      title="ورود در دستگاه دیگر"
      subtitle="این صفحه برای تأیید ورود روی دستگاه دیگری (مثلاً لپ‌تاپ) باز شده است."
    >
      {status === "success" ? (
        <div className="space-y-4 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-brand/10 text-brand">
            <CheckCircle2 className="size-8" strokeWidth={1.75} />
          </span>
          <p className="text-sm leading-7">
            ورود تأیید شد. حالا می‌توانید به دستگاه دیگر برگردید؛ به‌طور خودکار
            وارد حساب می‌شوید.
          </p>
          <p className="text-xs leading-6 text-muted-foreground">
            این گوشی وارد حساب نشد؛ فقط ورود دستگاه دیگر تأیید شد.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="rounded-xl bg-muted px-3 py-3 text-xs leading-6 text-muted-foreground">
            برای تأیید، دکمهٔ زیر را بزنید و با کلید عبور همین حساب (چهره، اثر
            انگشت یا رمز قفل دستگاه) هویت خود را تأیید کنید.
          </p>
          <Button
            type="button"
            className="w-full"
            onClick={() => void approve()}
            loading={status === "working"}
          >
            {status === "working" ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.75} />
            ) : (
              <Fingerprint className="size-4" strokeWidth={1.75} />
            )}
            تأیید با کلید عبور
          </Button>
          {status === "error" && error ? (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <p className="text-xs leading-6 text-muted-foreground">
            اگر شما درخواست ورود در دستگاه دیگری نداده‌اید، این صفحه را ببندید و
            تأیید نکنید.
          </p>
        </div>
      )}
    </AuthShell>
  );
}
