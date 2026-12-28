"use client";

import { useEffect, useState } from "react";
import { Fingerprint } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { Button } from "../ui/button";
import { PasskeyActivationDialog } from "./passkey-activation-dialog";

const PROMPT_STORAGE_KEY = "passkeyPromptPending";

export function PasskeyPromptGate() {
  const [open, setOpen] = useState(false);
  const [activationOpen, setActivationOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    if (window.sessionStorage.getItem(PROMPT_STORAGE_KEY) !== "1") {
      return;
    }
    window.sessionStorage.removeItem(PROMPT_STORAGE_KEY);
    setOpen(true);
    void apiRequest("/auth/passkey/prompt/seen", {
      method: "POST",
      body: "{}",
    }).catch(() => undefined);
  }, []);

  async function dismiss() {
    setOpen(false);
    try {
      await apiRequest("/auth/passkey/prompt/dismiss", {
        method: "POST",
        body: "{}",
      });
    } catch {
      // The prompt is already marked seen server-side; a failed dismiss should
      // not block the user or break the current SMS session.
    }
  }

  function activate() {
    setOpen(false);
    setActivationOpen(true);
  }

  return (
    <>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="passkey-prompt-title"
          className="fixed inset-0 z-[55] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-lg rounded-2xl border border-border bg-background p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-brand/10 p-2 text-brand">
                <Fingerprint className="size-5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <h2
                  id="passkey-prompt-title"
                  className="text-base font-bold"
                >
                  ورود سریع‌تر با کلید عبور
                </h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  دفعهٔ بعد بدون پیامک وارد شوید. با کلید عبور می‌توانید با
                  چهره، اثر انگشت یا رمز قفل دستگاه وارد شوید.
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => void dismiss()}>
                فعلاً نه
              </Button>
              <Button onClick={activate}>فعال‌سازی کلید عبور</Button>
            </div>
          </div>
        </div>
      ) : null}
      <PasskeyActivationDialog
        open={activationOpen}
        onClose={() => setActivationOpen(false)}
      />
    </>
  );
}
