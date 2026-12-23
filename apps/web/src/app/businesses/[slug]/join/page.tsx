"use client";

import { type FormEvent, use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, ShieldCheck, Store } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import { SocialIcon } from "@/components/ui/social-icon";
import {
  apiRequest,
  saveAuthUser,
  type AuthUser,
  type JoinInfoData,
} from "@/lib/api";
import { normalizeIranMobile } from "@/lib/phone";
import { fa, formatToman } from "@/lib/utils";

interface RequestResult {
  sent: boolean;
  devCode?: string;
}

interface VerifyResult {
  user: AuthUser;
  business: { id: string; name: string };
  membership: { id: string; status: string };
}

export default function JoinBusinessPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [info, setInfo] = useState<JoinInfoData | null>(null);
  const [fetching, setFetching] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState<"form" | "otp">("form");
  const [form, setForm] = useState({
    fullName: "",
    nationalId: "",
    phone: "",
  });
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [lastChannel, setLastChannel] = useState<"bale" | "sms">("bale");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    apiRequest<JoinInfoData>(`/public/businesses/${slug}/join`)
      .then((data) => {
        if (!cancelled) setInfo(data);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLoadError((caught as Error).message);
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  function validate(): string | null {
    if (form.fullName.trim().length < 2) {
      return "نام و نام خانوادگی را وارد کنید.";
    }
    if (!/^\d{10}$/.test(form.nationalId)) {
      return "کد ملی باید ۱۰ رقم باشد.";
    }
    const phone = normalizeIranMobile(form.phone);
    if (!phone) {
      return "شماره موبایل معتبر نیست (مثال: 09123456789).";
    }
    setForm((current) => ({ ...current, phone }));
    return null;
  }

  async function requestCode(channel: "bale" | "sms") {
    if (busyRef.current) return;
    setError("");
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    busyRef.current = true;
    setLoading(true);
    try {
      const result = await apiRequest<RequestResult>(
        `/public/businesses/${slug}/join/request`,
        {
          method: "POST",
          body: JSON.stringify({
            fullName: form.fullName.trim(),
            nationalId: form.nationalId,
            phone: normalizeIranMobile(form.phone),
            channel,
          }),
        },
      );
      setLastChannel(channel);
      setDevCode(result.devCode ?? null);
      setCode("");
      setStep("otp");
      setSeconds(60);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  async function verify(value?: string) {
    if (busyRef.current) return;
    const otp = value ?? code;
    setError("");
    if (!/^\d{5}$/.test(otp)) {
      setError("کد تأیید باید ۵ رقم باشد.");
      return;
    }
    busyRef.current = true;
    setLoading(true);
    try {
      const result = await apiRequest<VerifyResult>(
        `/public/businesses/${slug}/join/verify`,
        {
          method: "POST",
          body: JSON.stringify({
            fullName: form.fullName.trim(),
            nationalId: form.nationalId,
            phone: normalizeIranMobile(form.phone),
            code: otp,
          }),
        },
      );
      saveAuthUser(result.user);
      router.push(`/my/businesses/${result.business.id}`);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  function handleCodeChange(raw: string) {
    const value = raw.replace(/\D/g, "").slice(0, 5);
    setCode(value);
    if (value.length === 5) {
      void verify(value);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === "form") {
      void requestCode("bale");
    } else {
      void verify();
    }
  }

  if (fetching) {
    return <PageLoader />;
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Container className="flex max-w-lg flex-col gap-4 py-10">
          {loadError || !info ? (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {loadError || "این صفحه عضویت در دسترس نیست."}
            </p>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <Store className="size-6" strokeWidth={1.75} />
                  </span>
                  <div>
                    <CardTitle>{info.business.name}</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      عضویت در {info.package.name}
                      {info.business.city ? ` • ${info.business.city}` : ""}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {info.setting?.monthlyAmount ? (
                  <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2 text-sm">
                    <span className="text-muted-foreground">شهریه ماهانه</span>
                    <span className="font-semibold">
                      {formatToman(info.setting.monthlyAmount)}
                    </span>
                  </div>
                ) : null}
                {info.setting?.description ? (
                  <p className="text-sm text-muted-foreground">
                    {info.setting.description}
                  </p>
                ) : null}

                {error ? (
                  <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                ) : null}

                <form onSubmit={submit} className="space-y-4">
                  {step === "form" ? (
                    <>
                      <div>
                        <Label htmlFor="fullName">نام و نام خانوادگی</Label>
                        <Input
                          id="fullName"
                          value={form.fullName}
                          onChange={(event) =>
                            setForm({ ...form, fullName: event.target.value })
                          }
                          placeholder="مثال: سارا محمدی"
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="nationalId">کد ملی</Label>
                        <Input
                          id="nationalId"
                          dir="ltr"
                          inputMode="numeric"
                          value={form.nationalId}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              nationalId: event.target.value
                                .replace(/\D/g, "")
                                .slice(0, 10),
                            })
                          }
                          placeholder="0012345678"
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="phone">شماره موبایل</Label>
                        <Input
                          id="phone"
                          dir="ltr"
                          inputMode="tel"
                          value={form.phone}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              phone: event.target.value
                                .replace(/[^\d+\s-]/g, "")
                                .slice(0, 16),
                            })
                          }
                          placeholder="09123456789"
                          required
                        />
                      </div>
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
                        onClick={() => void requestCode("sms")}
                        disabled={loading}
                      >
                        <MessageSquare className="size-4" strokeWidth={1.75} />
                        ارسال کد با پیامک
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 rounded-xl bg-accent/50 px-3 py-2 text-xs text-accent-foreground">
                        <ShieldCheck className="size-4" strokeWidth={1.75} />
                        <span>
                          کد ۵ رقمی به شماره{" "}
                          <span dir="ltr">{normalizeIranMobile(form.phone)}</span>{" "}
                          ارسال شد.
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
                          onChange={(event) =>
                            handleCodeChange(event.target.value)
                          }
                          className="text-center text-lg tracking-widest"
                        />
                      </div>
                      {devCode ? (
                        <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                          کد آزمایشی (محیط توسعه):{" "}
                          <span dir="ltr">{devCode}</span>
                        </p>
                      ) : null}
                      <Button
                        type="submit"
                        className="w-full"
                        loading={loading}
                      >
                        تأیید و عضویت
                      </Button>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <button
                          type="button"
                          className="hover:text-foreground"
                          onClick={() => {
                            setStep("form");
                            setCode("");
                          }}
                        >
                          ویرایش اطلاعات
                        </button>
                        <button
                          type="button"
                          className="hover:text-foreground disabled:opacity-50"
                          disabled={seconds > 0 || loading}
                          onClick={() => void requestCode(lastChannel)}
                        >
                          {seconds > 0
                            ? `ارسال مجدد (${fa(seconds)})`
                            : "ارسال مجدد کد"}
                        </button>
                      </div>
                    </>
                  )}
                </form>
              </CardContent>
            </Card>
          )}
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}
