"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest, saveAuthUser, type AuthUser } from "@/lib/api";
import { Input, Label } from "../ui/input";
import { Button } from "../ui/button";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ProfileForm({ user }: { user: AuthUser }) {
  const [fullName, setFullName] = useState(user.fullName);
  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [nationalId, setNationalId] = useState(user.nationalId ?? "");
  const [birthDate, setBirthDate] = useState(user.birthDate ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState(user.email ?? "");
  const [verifiedEmail, setVerifiedEmail] = useState(user.email ?? "");
  const [emailOtpSentTo, setEmailOtpSentTo] = useState<string | null>(null);
  const [emailCode, setEmailCode] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [emailVerifying, setEmailVerifying] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [emailDevCode, setEmailDevCode] = useState<string | null>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const emailChanged =
    normalizedEmail !== (verifiedEmail ?? "").trim().toLowerCase();
  const identityVerified = Boolean(user.identityVerifiedAt);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const payload: Record<string, string> = { fullName };
      if (!identityVerified) {
        if (firstName.trim()) payload.firstName = firstName.trim();
        if (lastName.trim()) payload.lastName = lastName.trim();
        if (nationalId.trim()) payload.nationalId = nationalId.trim();
        if (birthDate.trim()) payload.birthDate = birthDate.trim();
      }
      const updated = await apiRequest<AuthUser>("/users/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      saveAuthUser({ ...user, ...updated });
      setSaved(true);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function handleEmailChange(value: string) {
    setEmail(value);
    setEmailError("");
    setEmailMessage("");
    if (
      emailOtpSentTo &&
      value.trim().toLowerCase() !== emailOtpSentTo
    ) {
      setEmailOtpSentTo(null);
      setEmailCode("");
      setEmailDevCode(null);
    }
  }

  async function requestEmailOtp() {
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setEmailError("ایمیل معتبر نیست (مثال: name@example.com)");
      return;
    }
    setEmailSending(true);
    setEmailError("");
    setEmailMessage("");
    try {
      const result = await apiRequest<{
        sent: boolean;
        expiresIn: number;
        devCode?: string;
      }>("/users/me/email/otp/request", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail }),
      });
      setEmail(normalizedEmail);
      setEmailOtpSentTo(normalizedEmail);
      setEmailCode("");
      setEmailDevCode(result.devCode ?? null);
      setEmailMessage("کد تأیید به ایمیل شما ارسال شد.");
    } catch (caught) {
      setEmailError((caught as Error).message);
    } finally {
      setEmailSending(false);
    }
  }

  async function verifyEmailOtp() {
    if (!emailOtpSentTo || normalizedEmail !== emailOtpSentTo) {
      setEmailError("ابتدا برای ایمیل جدید کد تأیید دریافت کنید.");
      return;
    }
    if (!/^\d{5}$/.test(emailCode)) {
      setEmailError("کد تأیید باید ۵ رقم باشد");
      return;
    }
    setEmailVerifying(true);
    setEmailError("");
    setEmailMessage("");
    try {
      const updated = await apiRequest<AuthUser>(
        "/users/me/email/otp/verify",
        {
          method: "POST",
          body: JSON.stringify({
            email: normalizedEmail,
            code: emailCode,
          }),
        },
      );
      saveAuthUser({ ...user, ...updated });
      const nextEmail = updated.email ?? normalizedEmail;
      setVerifiedEmail(nextEmail);
      setEmail(nextEmail);
      setEmailOtpSentTo(null);
      setEmailCode("");
      setEmailDevCode(null);
      setEmailMessage("ایمیل با موفقیت ثبت شد.");
    } catch (caught) {
      setEmailError((caught as Error).message);
    } finally {
      setEmailVerifying(false);
    }
  }

  return (
    <form className="space-y-6" onSubmit={submit}>
      <div className="flex flex-wrap items-center gap-2">
        {identityVerified ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-medium text-success">
            احراز هویت تکمیل شده
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-xs font-medium text-warning">
            احراز هویت تکمیل نشده
          </span>
        )}
        {user.licenseVerifiedAt ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
            مجوز شغلی تأییدشده
          </span>
        ) : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="fullName">نام و نام خانوادگی</Label>
          <Input
            id="fullName"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
            minLength={3}
            readOnly={identityVerified}
            className={identityVerified ? "bg-muted" : undefined}
          />
        </div>
        <div>
          <Label htmlFor="phone">شماره موبایل</Label>
          <Input
            id="phone"
            type="tel"
            dir="ltr"
            value={user.phone ?? ""}
            readOnly
            className="bg-muted"
          />
        </div>
        <div>
          <Label htmlFor="firstName">نام</Label>
          <Input
            id="firstName"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            readOnly={identityVerified}
            className={identityVerified ? "bg-muted" : undefined}
          />
        </div>
        <div>
          <Label htmlFor="lastName">نام خانوادگی</Label>
          <Input
            id="lastName"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            readOnly={identityVerified}
            className={identityVerified ? "bg-muted" : undefined}
          />
        </div>
        <div>
          <Label htmlFor="nationalId">کد ملی</Label>
          <Input
            id="nationalId"
            dir="ltr"
            inputMode="numeric"
            value={nationalId}
            onChange={(event) => setNationalId(event.target.value)}
            readOnly={identityVerified}
            className={identityVerified ? "bg-muted" : undefined}
            placeholder="0012345678"
          />
        </div>
        <div>
          <Label htmlFor="birthDate">تاریخ تولد</Label>
          <Input
            id="birthDate"
            dir="ltr"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            readOnly={identityVerified}
            className={identityVerified ? "bg-muted" : undefined}
            placeholder="۱۳۷۰/۰۱/۰۱"
          />
        </div>
      </div>
      {identityVerified ? (
        <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
          اطلاعات هویتی پس از تایید استعلام قابل تغییر نیست.
        </p>
      ) : null}
      <div className="space-y-3 rounded-xl border border-border p-4">
        <div>
          <Label htmlFor="email">ایمیل</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="email"
              type="email"
              dir="ltr"
              value={email}
              onChange={(event) => handleEmailChange(event.target.value)}
              placeholder="name@example.com"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void requestEmailOtp()}
              disabled={
                emailSending ||
                emailVerifying ||
                !normalizedEmail ||
                !emailChanged
              }
            >
              {emailSending ? <Loader2 className="size-4 animate-spin" /> : null}
              {emailOtpSentTo ? "ارسال مجدد کد" : "ارسال کد تأیید"}
            </Button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {verifiedEmail
              ? `ایمیل فعلی: ${verifiedEmail}`
              : "هنوز ایمیلی ثبت نشده است."}{" "}
            برای ثبت یا تغییر ایمیل، کد ارسال‌شده را وارد کنید.
          </p>
        </div>
        {emailOtpSentTo ? (
          <div className="space-y-2">
            <Label htmlFor="emailCode">کد تأیید ایمیل</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="emailCode"
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={5}
                value={emailCode}
                onChange={(event) =>
                  setEmailCode(
                    event.target.value.replace(/\D/g, "").slice(0, 5),
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void verifyEmailOtp();
                  }
                }}
                placeholder="۵ رقمی"
                className="text-center tracking-widest"
              />
              <Button
                type="button"
                onClick={() => void verifyEmailOtp()}
                disabled={emailVerifying || emailCode.length !== 5}
              >
                {emailVerifying ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                تأیید و ثبت ایمیل
              </Button>
            </div>
            {emailDevCode ? (
              <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                کد آزمایشی (محیط توسعه):{" "}
                <span dir="ltr">{emailDevCode}</span>
              </p>
            ) : null}
          </div>
        ) : null}
        {emailError ? (
          <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {emailError}
          </p>
        ) : null}
        {emailMessage ? (
          <p className="text-xs text-success">{emailMessage}</p>
        ) : null}
      </div>
      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : null}
          ذخیره تغییرات
        </Button>
        {saved ? (
          <span className="text-xs text-success">تغییرات ذخیره شد.</span>
        ) : null}
      </div>
    </form>
  );
}
