"use client";

import { type ChangeEvent, useEffect, useState } from "react";
import { Copy, ImagePlus, Loader2, Sparkles } from "lucide-react";
import { StorePage } from "@/components/store/store-page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  apiRequest,
  type AiAdResultData,
  type AiAdStyleData,
} from "@/lib/api";

const MAX_SIZE = 10 * 1024 * 1024;

export default function AiAdsPage() {
  const [styles, setStyles] = useState<AiAdStyleData[]>([]);
  const [style, setStyle] = useState("luxury-studio");
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState<AiAdResultData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    apiRequest<AiAdStyleData[]>("/me/ai/styles")
      .then((data) => {
        setStyles(data);
        if (data[0]) {
          setStyle(data[0].key);
        }
      })
      .catch(() => undefined);
  }, []);

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setError("");
    setNotice("");
    if (selected && selected.size > MAX_SIZE) {
      setError("حجم تصویر باید کمتر از ۱۰ مگابایت باشد.");
      return;
    }
    setFile(selected);
    setPreview(selected ? URL.createObjectURL(selected) : "");
  }

  async function generate() {
    if (!file) {
      setError("ابتدا عکس محصول را انتخاب کنید.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("style", style);
      if (prompt.trim()) {
        form.append("prompt", prompt.trim());
      }
      const data = await apiRequest<AiAdResultData>("/me/ai/product-ad", {
        method: "POST",
        body: form,
      });
      setResult(data);
      setNotice("تصویر تبلیغاتی ساخته شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl() {
    if (!result) {
      return;
    }
    try {
      await navigator.clipboard.writeText(result.url);
      setNotice("لینک تصویر کپی شد.");
    } catch {
      setError("کپی لینک در مرورگر ممکن نشد.");
    }
  }

  return (
    <StorePage
      title="تبلیغ‌ساز هوش مصنوعی"
      subtitle="تبدیل عکس سادهٔ محصول به تصویر تبلیغاتی حرفه‌ای"
    >
      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        <Card className="space-y-3 p-4">
          <div>
            <Label htmlFor="ai-file">عکس محصول</Label>
            <Input
              id="ai-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={pickFile}
            />
          </div>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="پیش‌نمایش محصول"
              width={800}
              height={600}
              className="max-h-48 w-full rounded-xl object-contain ring-1 ring-border"
            />
          ) : null}
          <div>
            <Label htmlFor="ai-style">سبک تبلیغ</Label>
            <Select
              id="ai-style"
              value={style}
              onChange={(event) => setStyle(event.target.value)}
            >
              {(styles.length
                ? styles
                : [{ key: "luxury-studio", label: "استودیوی لوکس" }]
              ).map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="ai-prompt">توضیح تکمیلی (اختیاری)</Label>
            <Textarea
              id="ai-prompt"
              rows={3}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="مثلاً: پس‌زمینهٔ چوبی گرم با نور طبیعی"
            />
          </div>
          <Button
            className="w-full"
            onClick={() => void generate()}
            disabled={busy || !file}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}
            ساخت تصویر تبلیغاتی
          </Button>
          <p className="text-[11px] text-muted-foreground">
            محصول اصلی تغییر نمی‌کند؛ فقط پس‌زمینه، نور و ترکیب‌بندی بازسازی
            می‌شود. تولید ممکن است تا یک دقیقه طول بکشد.
          </p>
        </Card>

        <Card className="flex min-h-[24rem] flex-col p-4">
          {error ? (
            <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="mb-3 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
              {notice}
            </p>
          ) : null}
          {result ? (
            <div className="space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={result.url}
                alt="تصویر تبلیغاتی محصول"
                width={800}
                height={800}
                className="mx-auto max-h-[28rem] rounded-xl object-contain ring-1 ring-border"
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => void copyUrl()}>
                  <Copy className="size-4" />
                  کپی لینک
                </Button>
                <a
                  href={result.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center rounded-xl border border-border px-3 text-sm hover:bg-muted"
                >
                  مشاهدهٔ اصلی
                </a>
              </div>
              <p className="text-[11px] text-muted-foreground" dir="ltr">
                {result.model} · {result.style}
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
              <ImagePlus className="size-8" />
              نتیجهٔ تصویر تبلیغاتی اینجا نمایش داده می‌شود.
            </div>
          )}
        </Card>
      </div>
    </StorePage>
  );
}
