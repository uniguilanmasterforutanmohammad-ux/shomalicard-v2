"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Inbox, Loader2, X } from "lucide-react";
import { apiRequest, type TaxonomyRequestData } from "@/lib/api";
import { fa } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";

export function TaxonomyRequests({ type }: { type: "CITY" | "CATEGORY" }) {
  const [items, setItems] = useState<TaxonomyRequestData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<TaxonomyRequestData[]>(
        `/admin/taxonomy-requests?type=${type}&status=PENDING`,
      );
      setItems(Array.isArray(data) ? data : []);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    void load();
  }, [load]);

  async function resolve(
    id: string,
    action: "approve" | "reject",
    noteText?: string,
  ) {
    setBusyId(id);
    setError("");
    try {
      await apiRequest(`/admin/taxonomy-requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          action,
          ...(noteText?.trim() ? { note: noteText.trim() } : {}),
        }),
      });
      setRejectingId(null);
      setNote("");
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  const label = type === "CITY" ? "شهر" : "دسته‌بندی";

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          درخواست‌های افزودن {label}
        </h3>
        <Badge variant="warning">{fa(items.length)} در انتظار</Badge>
      </div>

      {error ? (
        <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-10 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
          <Inbox className="size-6" />
          درخواستی در انتظار بررسی نیست.
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-border p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    کسب‌وکار: {item.business?.name ?? "—"}
                    {item.business?.status ? ` · وضعیت: ${item.business.status}` : ""}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    ثبت‌شده در{" "}
                    {new Date(item.createdAt).toLocaleString("fa-IR")}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === item.id}
                    onClick={() => void resolve(item.id, "approve")}
                  >
                    {busyId === item.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    تأیید
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === item.id}
                    onClick={() => {
                      setRejectingId(
                        rejectingId === item.id ? null : item.id,
                      );
                      setNote("");
                    }}
                  >
                    <X className="size-4" />
                    رد
                  </Button>
                </div>
              </div>

              {rejectingId === item.id ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Input
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="دلیل رد (اختیاری)"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={busyId === item.id}
                    onClick={() => void resolve(item.id, "reject", note)}
                  >
                    ثبت رد
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
