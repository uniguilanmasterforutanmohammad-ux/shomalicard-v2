"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import qrcode from "qrcode-generator";
import { Loader2, QrCode, RefreshCw, X } from "lucide-react";
import { apiRequest, saveAuthUser } from "@/lib/api";
import { fa } from "@/lib/utils";
import { Button } from "../ui/button";
import type { SessionUser } from "./otp-auth";

interface HandoffStartResult {
  handoffId: string;
  expiresIn: number;
}

type HandoffStatus =
  | { status: "pending" }
  | { status: "expired" }
  | { status: "approved"; user: SessionUser };

type Phase = "loading" | "ready" | "expired" | "error";

export function PasskeyQrLogin({
  open,
  onClose,
  onAuthenticated,
}: {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: SessionUser) => void;
}) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [handoffId, setHandoffId] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState("");
  const onAuthenticatedRef = useRef(onAuthenticated);

  useEffect(() => {
    onAuthenticatedRef.current = onAuthenticated;
  }, [onAuthenticated]);

  const startHandoff = useCallback(async () => {
    setPhase("loading");
    setError("");
    setHandoffId(null);
    setQrUrl("");
    try {
      const result = await apiRequest<HandoffStartResult>(
        "/auth/passkey/handoff/start",
        { method: "POST", body: "{}" },
      );
      setHandoffId(result.handoffId);
      setQrUrl(`${window.location.origin}/login/handoff/${result.handoffId}`);
      setSecondsLeft(result.expiresIn);
      setPhase("ready");
    } catch (caught) {
      setError((caught as Error).message || "شروع ورود با QR ناموفق بود");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    if (open) {
      void startHandoff();
      return;
    }
    setPhase("loading");
    setHandoffId(null);
    setQrUrl("");
    setError("");
  }, [open, startHandoff]);

  useEffect(() => {
    if (!open || phase !== "ready") {
      return;
    }
    if (secondsLeft <= 0) {
      setPhase("expired");
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [open, phase, secondsLeft]);

  useEffect(() => {
    if (!open || phase !== "ready" || !handoffId) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const result = await apiRequest<HandoffStatus>(
          `/auth/passkey/handoff/${handoffId}/status`,
          { method: "GET" },
        );
        if (cancelled) {
          return;
        }
        if (result.status === "approved") {
          saveAuthUser(result.user);
          onAuthenticatedRef.current(result.user);
          return;
        }
        if (result.status === "expired") {
          setPhase("expired");
          return;
        }
      } catch {
        // Transient errors: keep polling until the countdown ends.
      }
      if (!cancelled) {
        timer = setTimeout(poll, 2000);
      }
    };
    timer = setTimeout(poll, 1200);
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [open, phase, handoffId]);

  const qrSvg = useMemo(() => {
    if (!qrUrl) {
      return "";
    }
    const qr = qrcode(0, "M");
    qr.addData(qrUrl);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }, [qrUrl]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="passkey-qr-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-brand/10 p-2 text-brand">
              <QrCode className="size-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h2 id="passkey-qr-title" className="text-base font-bold">
                ورود با QR از گوشی
              </h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                این QR را با دوربین گوشی‌ای که کلید عبور روی آن است اسکن کنید
                و ورود را روی گوشی تأیید کنید.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-3">
          {phase === "loading" ? (
            <div className="flex size-56 items-center justify-center rounded-2xl border border-border bg-muted text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span className="ms-2">در حال ساخت QR...</span>
            </div>
          ) : phase === "ready" && qrSvg ? (
            <>
              <div
                className="size-56 overflow-hidden rounded-2xl border border-border bg-white p-2 [&_svg]:size-full"
                aria-label="کد QR ورود"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <p className="text-xs text-muted-foreground">
                زمان باقی‌مانده: {fa(secondsLeft)} ثانیه
              </p>
            </>
          ) : phase === "expired" ? (
            <div className="flex size-56 items-center justify-center rounded-2xl border border-border bg-muted text-center text-sm text-muted-foreground">
              زمان QR تمام شد.
            </div>
          ) : (
            <div className="flex size-56 items-center justify-center rounded-2xl border border-border bg-muted p-3 text-center text-xs text-muted-foreground">
              {error || "خطایی رخ داد"}
            </div>
          )}
        </div>

        <div className="mt-4 space-y-2">
          {phase === "expired" || phase === "error" ? (
            <Button
              type="button"
              className="w-full"
              onClick={() => void startHandoff()}
            >
              <RefreshCw className="size-4" strokeWidth={1.75} />
              تلاش دوباره
            </Button>
          ) : null}
          <p className="rounded-xl bg-muted px-3 py-2 text-xs leading-6 text-muted-foreground">
            این روش به بلوتوث نیاز ندارد. اگر گوشی‌تان کلید عبور این حساب را
            ندارد، ابتدا روی گوشی آن را بسازید.
          </p>
        </div>
      </div>
    </div>
  );
}
