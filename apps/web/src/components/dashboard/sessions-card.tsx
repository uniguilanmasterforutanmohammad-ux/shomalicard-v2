"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Globe,
  Loader2,
  LogOut,
  Monitor,
  Smartphone,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest, clearSession, type SessionData } from "@/lib/api";

function formatDateTime(value: string): string {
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

function describeUserAgent(userAgent: string | null): {
  label: string;
  mobile: boolean;
} {
  if (!userAgent) {
    return { label: "دستگاه ناشناس", mobile: false };
  }
  const ua = userAgent.toLowerCase();
  const mobile = /mobile|android|iphone|ipad|ipod/.test(ua);
  let browser = "مرورگر ناشناس";
  if (ua.includes("edg/")) {
    browser = "Edge";
  } else if (ua.includes("opr/") || ua.includes("opera")) {
    browser = "Opera";
  } else if (ua.includes("chrome/") && !ua.includes("chromium")) {
    browser = "Chrome";
  } else if (ua.includes("firefox/")) {
    browser = "Firefox";
  } else if (ua.includes("safari/")) {
    browser = "Safari";
  }
  let os = "";
  if (ua.includes("android")) {
    os = "Android";
  } else if (/iphone|ipad|ipod/.test(ua)) {
    os = "iOS";
  } else if (ua.includes("windows")) {
    os = "Windows";
  } else if (ua.includes("mac os")) {
    os = "macOS";
  } else if (ua.includes("linux")) {
    os = "Linux";
  }
  return {
    label: os ? `${browser} · ${os}` : browser,
    mobile,
  };
}

export function SessionsCard() {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setSessions(await apiRequest<SessionData[]>("/users/me/sessions"));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(session: SessionData) {
    if (
      !window.confirm(
        session.isCurrent
          ? "خروج از نشست فعلی؟ برای ادامه دوباره وارد شوید."
          : "این نشست بسته شود؟",
      )
    ) {
      return;
    }
    setBusyId(session.id);
    setError("");
    try {
      await apiRequest(`/users/me/sessions/${session.id}`, {
        method: "DELETE",
      });
      if (session.isCurrent) {
        clearSession();
        router.replace("/login");
        router.refresh();
        return;
      }
      setSessions((current) =>
        current.filter((item) => item.id !== session.id),
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function revokeAll() {
    if (!window.confirm("از همهٔ نشست‌ها خارج می‌شوید. ادامه می‌دهید؟")) {
      return;
    }
    setBusyAll(true);
    setError("");
    try {
      await apiRequest("/users/me/sessions", { method: "DELETE" });
      clearSession();
      router.replace("/login");
      router.refresh();
    } catch (caught) {
      setError((caught as Error).message);
      setBusyAll(false);
    }
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>نشست‌های من</CardTitle>
        {sessions.length > 0 ? (
          <Button
            size="sm"
            variant="outline"
            className="text-destructive"
            loading={busyAll}
            onClick={() => void revokeAll()}
          >
            <Trash2 className="size-4" />
            خروج از همه نشست‌ها
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        {loading ? (
          <div className="flex justify-center py-8 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : sessions.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            نشست فعالی یافت نشد.
          </p>
        ) : (
          <ul className="space-y-3">
            {sessions.map((session) => {
              const device = describeUserAgent(session.userAgent);
              const DeviceIcon = device.mobile ? Smartphone : Monitor;
              return (
                <li
                  key={session.id}
                  className="rounded-xl border border-border p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <span className="rounded-lg bg-accent p-2 text-accent-foreground">
                        <DeviceIcon className="size-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                          <span className="truncate">{device.label}</span>
                          {session.isCurrent ? (
                            <Badge variant="success">نشست فعلی</Badge>
                          ) : null}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Globe className="size-3.5" />
                            <span dir="ltr">{session.ip ?? "—"}</span>
                          </span>
                          <span>آخرین فعالیت: {formatDateTime(session.lastUsedAt)}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          شروع نشست: {formatDateTime(session.createdAt)}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busyId === session.id}
                      onClick={() => void revoke(session)}
                    >
                      <LogOut className="size-4" />
                      خروج
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
