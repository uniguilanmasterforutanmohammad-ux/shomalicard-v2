"use client";

import { useCallback, useEffect, useState } from "react";
import { Clock, Loader2, MapPin, Save } from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { BoostIcon } from "@/components/business/boost-icon";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  apiRequest,
  type AdminHomeSectionData,
} from "@/lib/api";

interface SectionForm {
  title: string;
  subtitle: string;
  isActive: boolean;
  displayCount: string;
  sortOrder: string;
  durationDays: string;
  price: string;
}

function toForm(section: AdminHomeSectionData): SectionForm {
  return {
    title: section.title,
    subtitle: section.subtitle ?? "",
    isActive: section.isActive,
    displayCount: String(section.displayCount),
    sortOrder: String(section.sortOrder),
    durationDays: String(section.durationDays ?? 7),
    price: String(section.price ?? 0),
  };
}

function sectionNote(section: AdminHomeSectionData): string {
  switch (section.kind) {
    case "latest":
      return "ترتیب این کادر همیشه بر اساس جدیدترین کسب‌وکارهای فعال است.";
    case "featured":
      return "تعداد جایگاه‌ها و مدت نمایش، همان تنظیمات خرید بسته «ویژه‌ها» است؛ در صورت پر بودن ظرفیت، زمان انتشار و پایان نمایش به خریدار نشان داده می‌شود.";
    case "exclusive":
      return "هر روز یک شهر و دسته‌بندی به‌صورت تصادفی از میان کسب‌وکارهای فعال انتخاب می‌شود و تا پایان روز ثابت می‌ماند.";
    default:
      return "کسب‌وکارهایی که بسته فعال این بخش را دارند در این کادر نمایش داده می‌شوند.";
  }
}

function SectionIcon({ section }: { section: AdminHomeSectionData }) {
  if (section.kind === "latest") {
    return <Clock className="size-5" strokeWidth={1.75} />;
  }
  if (section.kind === "exclusive") {
    return <MapPin className="size-5" strokeWidth={1.75} />;
  }
  return (
    <BoostIcon
      slug={section.boostSlug ?? section.key}
      className="size-5"
    />
  );
}

function AdminHomeSections() {
  const [sections, setSections] = useState<AdminHomeSectionData[]>([]);
  const [forms, setForms] = useState<Record<string, SectionForm>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<AdminHomeSectionData[]>(
        "/admin/home-sections",
      );
      setSections(data);
      setForms(
        Object.fromEntries(data.map((section) => [section.key, toForm(section)])),
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function updateForm(key: string, patch: Partial<SectionForm>) {
    setForms((current) => ({
      ...current,
      [key]: { ...current[key], ...patch },
    }));
  }

  async function save(section: AdminHomeSectionData) {
    const form = forms[section.key];
    if (!form) {
      return;
    }
    setBusy(section.key);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        isActive: form.isActive,
        displayCount: Number(form.displayCount) || 1,
        sortOrder: Number(form.sortOrder) || 0,
      };
      if (section.kind === "featured") {
        payload.durationDays = Number(form.durationDays) || 1;
        payload.price = Number(form.price) || 0;
      }
      await apiRequest(`/admin/home-sections/${section.key}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setNotice(`تنظیمات کادر «${form.title}» ذخیره شد.`);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="کادرهای صفحه اصلی"
      subtitle="مدیریت کادرهای جدیدترین‌ها، ویژه‌ها، اختصاصی و کادرهای بسته‌های افزایش بازدید"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {sections.map((section) => {
            const form = forms[section.key];
            if (!form) {
              return null;
            }
            return (
              <Card key={section.key} className="p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-xl bg-accent p-2 text-accent-foreground">
                      <SectionIcon section={section} />
                    </span>
                    <div>
                      <h3 className="font-semibold">{section.title}</h3>
                      <p dir="ltr" className="text-xs text-muted-foreground">
                        {section.key}
                      </p>
                    </div>
                  </div>
                  <Badge variant={section.isActive ? "success" : "default"}>
                    {section.isActive ? "فعال" : "غیرفعال"}
                  </Badge>
                </div>

                <p className="mb-4 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs leading-6 text-muted-foreground">
                  {sectionNote(section)}
                </p>

                <div className="space-y-3">
                  <div>
                    <Label htmlFor={`home-title-${section.key}`}>عنوان کادر</Label>
                    <Input
                      id={`home-title-${section.key}`}
                      value={form.title}
                      onChange={(event) =>
                        updateForm(section.key, { title: event.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor={`home-subtitle-${section.key}`}>
                      زیرعنوان (اختیاری)
                    </Label>
                    <Textarea
                      id={`home-subtitle-${section.key}`}
                      className="min-h-16"
                      value={form.subtitle}
                      onChange={(event) =>
                        updateForm(section.key, {
                          subtitle: event.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor={`home-count-${section.key}`}>
                        {section.kind === "featured"
                          ? "تعداد جایگاه‌های ویژه"
                          : "تعداد نمایش در کادر"}
                      </Label>
                      <Input
                        id={`home-count-${section.key}`}
                        dir="ltr"
                        inputMode="numeric"
                        value={form.displayCount}
                        onChange={(event) =>
                          updateForm(section.key, {
                            displayCount: event.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor={`home-order-${section.key}`}>ترتیب</Label>
                      <Input
                        id={`home-order-${section.key}`}
                        dir="ltr"
                        inputMode="numeric"
                        value={form.sortOrder}
                        onChange={(event) =>
                          updateForm(section.key, {
                            sortOrder: event.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  {section.kind === "featured" ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor={`home-duration-${section.key}`}>
                          مدت نمایش (روز)
                        </Label>
                        <Input
                          id={`home-duration-${section.key}`}
                          dir="ltr"
                          inputMode="numeric"
                          value={form.durationDays}
                          onChange={(event) =>
                            updateForm(section.key, {
                              durationDays: event.target.value,
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label htmlFor={`home-price-${section.key}`}>
                          قیمت (تومان)
                        </Label>
                        <Input
                          id={`home-price-${section.key}`}
                          dir="ltr"
                          inputMode="numeric"
                          value={form.price}
                          onChange={(event) =>
                            updateForm(section.key, {
                              price: event.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  ) : null}

                  <label className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(event) =>
                        updateForm(section.key, {
                          isActive: event.target.checked,
                        })
                      }
                    />
                    نمایش این کادر در صفحه اصلی
                  </label>

                  <Button
                    loading={busy === section.key}
                    onClick={() => void save(section)}
                  >
                    <Save className="size-4" />
                    ذخیره تنظیمات
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </PanelLayout>
  );
}

export default function AdminHomeSectionsPage() {
  return (
    <AdminGate>
      <AdminHomeSections />
    </AdminGate>
  );
}
