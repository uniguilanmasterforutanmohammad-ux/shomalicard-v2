"use client";

import { useEffect, useRef, useState } from "react";
import {
  browserSupportsWebAuthn,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
} from "@simplewebauthn/browser";
import { Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { Button } from "../ui/button";
import { Input, Label } from "@/components/ui/input";

type SmsMode = "otp" | "webotp";

interface RegisterRequestResult {
  sent: boolean;
  expiresIn: number;
  attemptId: string;
  mode?: SmsMode;
  devCode?: string;
}

interface RegisterOptionsResult {
  options: PublicKeyCredentialCreationOptionsJSON;
  grantId: string;
  attemptId: string;
}

type Status =
  | "idle"
  | "sending"
  | "waiting-otp"
  | "registering"
  | "success"
  | "error"
  | "unsupported";

function supportsWebOtp(): boolean {
  if (typeof window === "undefined" || !window.isSecureContext) {
    return false;
  }
  if (typeof navigator === "undefined" || !("credentials" in navigator)) {
    return false;
  }
  return "OTPCredential" in window;
}

function isIosSafari(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (ua.includes("Macintosh") &&
      typeof document !== "undefined" &&
      "ontouchend" in document);
  const isSafari =
    /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome|Android/.test(ua);
  return isIos && isSafari;
}

function readWebOtpCode(controller: AbortController): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => controller.abort(), 120_000);
    const options = {
      otp: { transport: ["sms"] },
      signal: controller.signal,
    } as unknown as CredentialRequestOptions;
    navigator.credentials
      .get(options)
      .then((credential) => {
        clearTimeout(timer);
        const code = (credential as unknown as { code?: string } | null)?.code;
        if (!code || !/^\d{5}$/.test(code)) {
          reject(new Error("کد پیامکی دریافت نشد"));
          return;
        }
        resolve(code);
      })
      .catch((error: unknown) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

function friendlyActivationError(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    if (error.name === "NotAllowedError" || error.name === "AbortError") {
      return "ثبت کلید عبور لغو شد یا زمان دریافت کد تمام شد. نشست فعلی شما بدون تغییر است.";
    }
    if (error.name === "InvalidStateError") {
      return "این کلید عبور قبلاً روی این دستگاه ثبت شده است.";
    }
  }
  return "ثبت کلید عبور ناموفق بود. دوباره تلاش کنید.";
}

export function PasskeyActivationDialog({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<SmsMode | null>(null);
  const [attemptId, setAttemptId] = useState("");
  const [devCode, setDevCode] = useState("");
  const [code, setCode] = useState("");
  const startedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      startedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
      setStatus("idle");
      setError("");
      setMode(null);
      setAttemptId("");
      setDevCode("");
      setCode("");
      return;
    }
    if (startedRef.current) {
      return;
    }
    startedRef.current = true;
    void begin();
    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        abortRef.current?.abort();
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  async function begin() {
    setError("");
    setCode("");
    setAttemptId("");
    setDevCode("");
    setMode(null);

    if (!browserSupportsWebAuthn()) {
      setStatus("unsupported");
      return;
    }

    setStatus("sending");

    let resolvedMode: SmsMode = "otp";
    try {
      const config = await apiRequest<{ mode: SmsMode }>(
        "/auth/passkey/config",
      );
      resolvedMode = config.mode === "webotp" ? "webotp" : "otp";
    } catch {
      resolvedMode = "otp";
    }
    setMode(resolvedMode);

    if (resolvedMode === "webotp") {
      await beginWebOtp();
    } else {
      await beginManualOtp();
    }
  }

  async function beginWebOtp() {
    if (!supportsWebOtp()) {
      setStatus("unsupported");
      return;
    }

    const otpAbort = new AbortController();
    abortRef.current = otpAbort;
    const otpPromise = readWebOtpCode(otpAbort);

    try {
      const requestResult = await apiRequest<RegisterRequestResult>(
        "/auth/passkey/register/request",
        {
          method: "POST",
          body: "{}",
        },
      );

      let otpCode: string;
      if (requestResult.devCode) {
        otpAbort.abort();
        void otpPromise.catch(() => undefined);
        otpCode = requestResult.devCode;
      } else {
        setStatus("waiting-otp");
        otpCode = await otpPromise;
      }

      await completeRegistration(requestResult.attemptId, otpCode);
    } catch (caught) {
      otpAbort.abort();
      setError(friendlyActivationError(caught));
      setStatus("error");
    } finally {
      abortRef.current = null;
    }
  }

  async function beginManualOtp() {
    try {
      const requestResult = await apiRequest<RegisterRequestResult>(
        "/auth/passkey/register/request",
        {
          method: "POST",
          body: "{}",
        },
      );
      setAttemptId(requestResult.attemptId);
      setDevCode(requestResult.devCode ?? "");
      setStatus("waiting-otp");
    } catch (caught) {
      setError(friendlyActivationError(caught));
      setStatus("error");
    }
  }

  async function completeRegistration(currentAttemptId: string, otpCode: string) {
    setStatus("registering");
    const optionsResult = await apiRequest<RegisterOptionsResult>(
      "/auth/passkey/register/options",
      {
        method: "POST",
        body: JSON.stringify({
          attemptId: currentAttemptId,
          code: otpCode,
        }),
      },
    );
    const response = await startRegistration({
      optionsJSON: optionsResult.options,
    });
    await apiRequest("/auth/passkey/register/verify", {
      method: "POST",
      body: JSON.stringify({
        attemptId: optionsResult.attemptId,
        grantId: optionsResult.grantId,
        response,
      }),
    });
    setStatus("success");
    onSuccess?.();
  }

  async function submitManualCode() {
    if (status !== "waiting-otp" || mode !== "otp") {
      return;
    }
    if (!/^\d{5}$/.test(code)) {
      setError("کد ۵ رقمی پیامک‌شده را وارد کنید.");
      return;
    }
    setError("");
    try {
      await completeRegistration(attemptId, code);
    } catch (caught) {
      setError(friendlyActivationError(caught));
      setStatus("error");
    }
  }

  function retry() {
    startedRef.current = false;
    void begin();
  }

  function close() {
    abortRef.current?.abort();
    onClose();
  }

  if (!open) {
    return null;
  }

  const unsupportedMessage = isIosSafari()
    ? "در Safari آیفون امکان تأیید خودکار کد پیامکی برای فعال‌سازی کلید عبور وجود ندارد. برای ساخت کلید عبور، سایت را روی Chrome اندروید باز کنید."
    : "ثبت کلید عبور فقط در مرورگرهایی که WebOTP را پشتیبانی می‌کنند (مثلاً Chrome اندروید) ممکن است. برای ساخت اولین کلید عبور، سایت را روی گوشی سازگار باز کنید.";

  const isManualOtp = mode === "otp";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="passkey-activation-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg rounded-2xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-brand/10 p-2 text-brand">
            <ShieldCheck className="size-5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2
              id="passkey-activation-title"
              className="text-base font-bold"
            >
              فعال‌سازی کلید عبور
            </h2>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              اگر از گوشی قرضی یا دستگاه عمومی استفاده می‌کنید، روی آن کلید
              عبور نسازید.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-muted px-3 py-3 text-sm leading-7">
          {status === "unsupported" ? (
            <p>{unsupportedMessage}</p>
          ) : status === "sending" ? (
            <p className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              در حال ارسال کد تأیید به شمارهٔ تأییدشدهٔ حساب...
            </p>
          ) : status === "waiting-otp" && isManualOtp ? (
            <div className="space-y-3">
              <p className="flex items-center gap-2">
                <Smartphone className="size-4 shrink-0" strokeWidth={1.75} />
                کد ۵ رقمی به شمارهٔ تأییدشدهٔ حساب پیامک شد. آن را وارد کنید.
              </p>
              <div>
                <Label htmlFor="passkey-activation-code">کد تأیید</Label>
                <Input
                  id="passkey-activation-code"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={5}
                  placeholder="-----"
                  value={code}
                  onChange={(event) =>
                    setCode(
                      event.target.value.replace(/\D/g, "").slice(0, 5),
                    )
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void submitManualCode();
                    }
                  }}
                />
                {devCode ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    کد آزمایشی: {devCode}
                  </p>
                ) : null}
                {error ? (
                  <p className="mt-2 text-xs text-destructive">{error}</p>
                ) : null}
              </div>
            </div>
          ) : status === "waiting-otp" ? (
            <p className="flex items-center gap-2">
              <Smartphone className="size-4 shrink-0" strokeWidth={1.75} />
              کد پیامکی ارسال شد. در پنجرهٔ مرورگر اجازهٔ خواندن خودکار کد را
              بدهید.
            </p>
          ) : status === "registering" ? (
            <p className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              کد تأیید شد. پنجرهٔ ساخت کلید عبور را تکمیل کنید...
            </p>
          ) : status === "success" ? (
            <p className="text-success">
              کلید عبور با موفقیت ثبت شد. از این پس می‌توانید بدون پیامک وارد
              شوید.
            </p>
          ) : status === "error" ? (
            <p className="text-destructive">{error}</p>
          ) : (
            <p>در حال آماده‌سازی...</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {status === "waiting-otp" && isManualOtp ? (
            <>
              <Button variant="ghost" onClick={close}>
                بعداً
              </Button>
              <Button
                onClick={() => void submitManualCode()}
                disabled={code.length !== 5}
              >
                تأیید کد و ادامه
              </Button>
            </>
          ) : status === "error" ? (
            <>
              <Button variant="ghost" onClick={close}>
                بعداً
              </Button>
              <Button onClick={retry}>تلاش دوباره</Button>
            </>
          ) : status === "unsupported" ? (
            <>
              <Button variant="ghost" onClick={close}>
                بعداً
              </Button>
              <Button onClick={retry}>تلاش دوباره</Button>
            </>
          ) : status === "success" ? (
            <Button onClick={close}>بستن</Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
