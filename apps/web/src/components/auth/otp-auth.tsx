"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  browserSupportsWebAuthn,
  startAuthentication,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import {
  ArrowRight,
  Fingerprint,
  Mail,
  MessageSquare,
  QrCode,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { apiRequest, saveAuthUser } from "@/lib/api";
import { normalizeIranMobile } from "@/lib/phone";
import { Button } from "../ui/button";
import { Input, Label } from "../ui/input";
import { SocialIcon } from "../ui/social-icon";
import { cn, fa } from "@/lib/utils";
import { PasskeyQrLogin } from "./passkey-qr-login";

export type AuthRole = "USER" | "BUSINESS" | "ADMIN";

const roleTabs: Array<{ value: AuthRole; label: string }> = [
  { value: "USER", label: "کاربر نهایی" },
  { value: "BUSINESS", label: "کسب‌وکار" },
  { value: "ADMIN", label: "ادمین" },
];

const redirects: Record<AuthRole, string> = {
  USER: "/dashboard",
  BUSINESS: "/business",
  ADMIN: "/admin",
};

type OtpChannel = "bale" | "sms" | "email";
type AuthMode = "phone" | "email";

interface RequestResult {
  sent: boolean;
  expiresIn: number;
  channels?: OtpChannel[];
  notBaleUser?: boolean;
  devCode?: string;
}

export interface SessionUser {
  id: string;
  fullName: string;
  role: AuthRole;
}

interface VerifyResult {
  user: SessionUser;
  passkeyPrompt?: boolean;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function OtpAuth({
  defaultRole = "USER",
  showRoleTabs = false,
  onAuthenticated,
}: {
  defaultRole?: AuthRole;
  showRoleTabs?: boolean;
  onAuthenticated?: (user: SessionUser) => void;
}) {
  const router = useRouter();
  const [role, setRole] = useState<AuthRole>(defaultRole);
  const [mode, setMode] = useState<AuthMode>("phone");
  const [step, setStep] = useState<"input" | "otp">("input");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [channels, setChannels] = useState<OtpChannel[]>([]);
  const [lastChannel, setLastChannel] = useState<OtpChannel>("bale");
  const [seconds, setSeconds] = useState(0);
  const [qrOpen, setQrOpen] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    if (seconds <= 0) {
      return;
    }
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const identifier = mode === "phone" ? phone : email;

  function selectRole(next: AuthRole) {
    setRole(next);
    setError("");
  }

  function selectMode(next: AuthMode) {
    setMode(next);
    setError("");
    setChannels([]);
    setDevCode(null);
  }

  function startOtp(result: RequestResult, channel: OtpChannel) {
    setLastChannel(channel);
    setDevCode(result.devCode ?? null);
    setChannels(result.channels ?? []);
    setCode("");
    setStep("otp");
    setSeconds(60);
  }

  async function requestPhoneCode(channel: "bale" | "sms") {
    if (busyRef.current) {
      return;
    }
    setError("");
    const normalized = normalizeIranMobile(phone);
    if (!normalized) {
      setError("شماره موبایل معتبر نیست (مثال: 09123456789)");
      return;
    }
    setPhone(normalized);
    busyRef.current = true;
    setLoading(true);
    try {
      const result = await apiRequest<RequestResult>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: normalized, role, channel }),
      });
      if (result.sent) {
        startOtp(result, channel);
      } else {
        setChannels([]);
        setError(
          result.notBaleUser
            ? "این شماره در بله عضو نیست. برای دریافت کد، دکمه «ارسال کد با پیامک» را بزنید."
            : "ارسال از طریق بله ممکن نشد. با پیامک امتحان کنید.",
        );
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  async function requestEmailCode() {
    if (busyRef.current) {
      return;
    }
    setError("");
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalized)) {
      setError("ایمیل معتبر نیست (مثال: name@example.com)");
      return;
    }
    setEmail(normalized);
    busyRef.current = true;
    setLoading(true);
    try {
      const result = await apiRequest<RequestResult>("/auth/email/otp/request", {
        method: "POST",
        body: JSON.stringify({ email: normalized, role }),
      });
      startOtp(result, "email");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  async function verifyOtp(codeOverride?: string) {
    if (busyRef.current) {
      return;
    }
    const value = codeOverride ?? code;
    setError("");
    if (!/^\d{5}$/.test(value)) {
      setError("کد تأیید باید ۵ رقم باشد");
      return;
    }
    busyRef.current = true;
    setLoading(true);
    try {
      const path =
        mode === "phone" ? "/auth/otp/verify" : "/auth/email/otp/verify";
      const body =
        mode === "phone"
          ? JSON.stringify({ phone, code: value, role })
          : JSON.stringify({ email, code: value, role });
      const result = await apiRequest<VerifyResult>(path, {
        method: "POST",
        body,
      });
      saveAuthUser(result.user);
      if (typeof window !== "undefined") {
        if (result.passkeyPrompt) {
          window.sessionStorage.setItem("passkeyPromptPending", "1");
        } else {
          window.sessionStorage.removeItem("passkeyPromptPending");
        }
      }
      if (onAuthenticated) {
        onAuthenticated(result.user);
      } else {
        router.push(redirects[result.user.role] ?? "/dashboard");
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  async function loginWithPasskey() {
    if (busyRef.current) {
      return;
    }
    setError("");
    if (!browserSupportsWebAuthn()) {
      setError("مرورگر شما از کلید عبور پشتیبانی نمی‌کند.");
      return;
    }
    busyRef.current = true;
    setLoading(true);
    try {
      const optionsResult = await apiRequest<{
        options: PublicKeyCredentialRequestOptionsJSON;
      }>("/auth/passkey/login/options", {
        method: "POST",
        body: "{}",
      });
      const response = await startAuthentication({
        optionsJSON: optionsResult.options,
      });
      const result = await apiRequest<VerifyResult>(
        "/auth/passkey/login/verify",
        {
          method: "POST",
          body: JSON.stringify({ response }),
        },
      );
      saveAuthUser(result.user);
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("passkeyPromptPending");
      }
      if (onAuthenticated) {
        onAuthenticated(result.user);
      } else {
        router.push(redirects[result.user.role] ?? "/dashboard");
      }
    } catch (caught) {
      if (
        caught instanceof Error &&
        (caught.name === "NotAllowedError" || caught.name === "AbortError")
      ) {
        setError(
          "ورود با کلید عبور لغو شد. می‌توانید با کد پیامکی وارد شوید.",
        );
      } else {
        setError(
          (caught as Error).message || "ورود با کلید عبور ناموفق بود",
        );
      }
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  function handleCodeChange(raw: string) {
    const value = raw.replace(/\D/g, "").slice(0, 5);
    setCode(value);
    if (value.length === 5) {
      void verifyOtp(value);
    }
  }

  function handleQrAuthenticated(user: SessionUser) {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem("passkeyPromptPending");
    }
    if (onAuthenticated) {
      onAuthenticated(user);
    } else {
      router.push(redirects[user.role] ?? "/dashboard");
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === "input") {
      if (mode === "phone") {
        void requestPhoneCode("bale");
      } else {
        void requestEmailCode();
      }
    } else {
      void verifyOtp();
    }
  }

  function resend() {
    if (mode === "phone") {
      void requestPhoneCode(lastChannel === "sms" ? "sms" : "bale");
    } else {
      void requestEmailCode();
    }
  }

  const sentNotice = channels.includes("email")
    ? `کد ۵ رقمی با ایمیل به ${identifier} ارسال شد.`
    : channels.includes("bale")
      ? `کد ۵ رقمی از طریق بله به شماره ${identifier} ارسال شد.`
      : channels.includes("sms")
        ? `کد ۵ رقمی با پیامک به شماره ${identifier} ارسال شد.`
        : `کد ۵ رقمی برای ${identifier} ارسال شد.`;
  const [noticeBefore, noticeAfter] = sentNotice.split(identifier);

  return (
    <div>
      {showRoleTabs ? (
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
          {roleTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => selectRole(tab.value)}
              className={cn(
                "rounded-lg py-2 text-sm font-medium transition-colors",
                role === tab.value
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      <div
        className={cn(
          "grid grid-cols-2 gap-1 rounded-xl bg-muted p-1",
          showRoleTabs ? "mt-3" : "mt-0",
        )}
      >
        <button
          type="button"
          onClick={() => selectMode("phone")}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition-colors",
            mode === "phone"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Smartphone className="size-4" strokeWidth={1.75} />
          موبایل
        </button>
        <button
          type="button"
          onClick={() => selectMode("email")}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition-colors",
            mode === "email"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Mail className="size-4" strokeWidth={1.75} />
          ایمیل
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {step === "input" ? (
          <>
            {mode === "phone" ? (
              <div>
                <Label htmlFor="phone">شماره موبایل</Label>
                <Input
                  id="phone"
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="09123456789"
                  value={phone}
                  onChange={(event) =>
                    setPhone(
                      event.target.value.replace(/[^\d+\s-]/g, "").slice(0, 16),
                    )
                  }
                />
              </div>
            ) : (
              <div>
                <Label htmlFor="email">ایمیل</Label>
                <Input
                  id="email"
                  type="email"
                  dir="ltr"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                  ورود با ایمیل فقط برای کاربرانی فعال است که قبلاً ایمیل خود را
                  در پروفایل ثبت کرده‌اند. اگر کاربر جدید هستید، ابتدا با شماره
                  موبایل ثبت‌نام کنید.
                </p>
              </div>
            )}

            {mode === "phone" ? (
              <>
                <Button type="submit" className="w-full" loading={loading}>
                  <SocialIcon
                    name="bale"
                    className="size-5"
                    iconClassName="size-3"
                  />
                  دریافت کد از طریق بله
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => requestPhoneCode("sms")}
                  disabled={loading}
                >
                  <MessageSquare className="size-4" strokeWidth={1.75} />
                  ارسال کد با پیامک
                </Button>
              </>
            ) : (
              <Button type="submit" className="w-full" loading={loading}>
                دریافت کد از طریق ایمیل
              </Button>
            )}
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>یا</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => void loginWithPasskey()}
              disabled={loading}
            >
              <Fingerprint className="size-4" strokeWidth={1.75} />
              ورود با کلید عبور
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => setQrOpen(true)}
              disabled={loading}
            >
              <QrCode className="size-4" strokeWidth={1.75} />
              ورود با QR از گوشی
            </Button>
            <p className="rounded-xl bg-muted px-3 py-2 text-xs leading-6 text-muted-foreground">
              کلید عبورتان روی گوشی است؟ روی «ورود با QR از گوشی» بزنید و QR را
              با دوربین گوشی اسکن کنید؛ این روش به بلوتوث نیاز ندارد.
            </p>
            <p className="text-xs leading-6 text-muted-foreground">
              اگر هنوز کلید عبور نساخته‌اید: برای ساخت اولین کلید عبور، سایت را
              روی گوشی سازگار باز کنید.
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 rounded-xl bg-accent/50 px-3 py-2 text-xs text-accent-foreground">
              <ShieldCheck className="size-4" strokeWidth={1.75} />
              <span>
                {noticeBefore}
                <span dir="ltr">{identifier}</span>
                {noticeAfter}
              </span>
            </div>
            <div>
              <Label htmlFor="code">کد تأیید</Label>
              <Input
                id="code"
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                placeholder="-----"
                maxLength={5}
                value={code}
                onChange={(event) => handleCodeChange(event.target.value)}
                className="text-center text-lg tracking-widest"
              />
            </div>
            {devCode ? (
              <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                کد آزمایشی (محیط توسعه): <span dir="ltr">{devCode}</span>
              </p>
            ) : null}
            <Button type="submit" className="w-full" loading={loading}>
              تأیید و ورود
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep("input");
                  setCode("");
                  setDevCode(null);
                  setChannels([]);
                  setError("");
                }}
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <ArrowRight className="size-3.5" strokeWidth={1.75} />
                تغییر {mode === "phone" ? "شماره" : "ایمیل"}
              </button>
              <button
                type="button"
                onClick={resend}
                disabled={seconds > 0 || loading}
                className="font-medium text-brand disabled:text-muted-foreground"
              >
                {seconds > 0 ? `ارسال مجدد (${fa(seconds)})` : "ارسال مجدد کد"}
              </button>
              {mode === "phone" && lastChannel === "bale" ? (
                <button
                  type="button"
                  onClick={() => requestPhoneCode("sms")}
                  disabled={loading}
                  className="font-medium text-brand disabled:text-muted-foreground"
                >
                  ارسال با پیامک
                </button>
              ) : null}
            </div>
          </>
        )}

        {error ? (
          <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </form>

      <PasskeyQrLogin
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onAuthenticated={handleQrAuthenticated}
      />
    </div>
  );
}
