"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  BadgeCheck,
  CreditCard,
  Loader2,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input, Select } from "@/components/ui/input";
import {
  apiRequest,
  type InquiryProviderData,
  type InquirySectionData,
} from "@/lib/api";

interface FlatService {
  slug: string;
  name: string;
  path: string;
  category: string | null;
  providerSlug: string;
  providerName: string;
}

const EMPTY_SECTIONS: Record<string, InquirySectionData> = {
  identity: { key: "identity", name: "استعلام هویتی", services: [] },
  phone: { key: "phone", name: "شماره‌های تماس تاییدشده", services: [] },
  card: { key: "card", name: "کارت‌های بانکی تاییدشده", services: [] },
  license: { key: "license", name: "اعتبار مجوز شغلی", services: [] },
};

function SectionCard({
  section,
  services,
  providers,
  icon,
  onChanged,
}: {
  section: InquirySectionData;
  services: FlatService[];
  providers: Array<{ slug: string; name: string }>;
  icon: ReactNode;
  onChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [providerSlug, setProviderSlug] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<
    { id?: string; label: string; all?: boolean } | null
  >(null);

  const term = search.trim().toLowerCase();
  const results = term
    ? services
        .filter(
          (service) =>
            (!providerSlug || service.providerSlug === providerSlug) &&
            !section.services.some((item) => item.slug === service.slug) &&
            (service.name.toLowerCase().includes(term) ||
              service.slug.toLowerCase().includes(term) ||
              service.path.toLowerCase().includes(term) ||
              (service.category ?? "").toLowerCase().includes(term)),
        )
        .slice(0, 30)
    : [];

  async function add(slug: string) {
    setBusy(slug);
    setError("");
    try {
      await apiRequest("/admin/inquiries/sections", {
        method: "POST",
        body: JSON.stringify({ sectionKey: section.key, serviceSlug: slug }),
      });
      setSearch("");
      onChanged();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function performDelete() {
    if (!pendingDelete) {
      return;
    }
    const target = pendingDelete;
    setBusy(target.all ? "__all__" : (target.id ?? null));
    setError("");
    try {
      if (target.all) {
        await Promise.all(
          section.services
            .filter((service) => service.id)
            .map((service) =>
              apiRequest(`/admin/inquiries/sections/${service.id}`, {
                method: "DELETE",
              }),
            ),
        );
      } else if (target.id) {
        await apiRequest(`/admin/inquiries/sections/${target.id}`, {
          method: "DELETE",
        });
      }
      setPendingDelete(null);
      onChanged();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          {icon}
          {section.name}
        </h3>
        {section.services.length ? (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            disabled={busy === "__all__"}
            onClick={() =>
              setPendingDelete({ label: "همه استعلام‌های این بخش", all: true })
            }
          >
            {busy === "__all__" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" />
            )}
            حذف همه
          </Button>
        ) : null}
      </div>

      {section.services.length ? (
        <ol className="mb-3 space-y-1.5">
          {section.services.map((service, index) => (
            <li
              key={service.slug}
              className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5 text-sm"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] text-muted-foreground">
                  {index + 1}
                </span>
                <span className="truncate">
                  {service.name}
                  {service.provider ? (
                    <span className="ms-1.5 text-xs text-muted-foreground">
                      ({service.provider})
                    </span>
                  ) : null}
                </span>
              </span>
              <button
                type="button"
                disabled={busy === service.id}
                onClick={() =>
                  setPendingDelete({ id: service.id, label: service.name })
                }
                className="text-destructive"
                aria-label="حذف"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mb-3 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          هنوز استعلامی برای این بخش ثبت نشده است.
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Select
          value={providerSlug}
          onChange={(event) => setProviderSlug(event.target.value)}
          className="sm:w-48"
          aria-label="فیلتر سرویس‌دهنده"
        >
          <option value="">همه سرویس‌دهنده‌ها</option>
          {providers.map((provider) => (
            <option key={provider.slug} value={provider.slug}>
              {provider.name}
            </option>
          ))}
        </Select>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="جستجوی استعلام برای افزودن…"
        />
      </div>

      {error ? (
        <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {term ? (
        <ul className="mt-2 max-h-64 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {results.map((service) => (
            <li
              key={service.slug}
              className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{service.name}</p>
                <p dir="ltr" className="text-xs text-muted-foreground">
                  {service.providerName} · {service.slug}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={busy === service.slug}
                onClick={() => void add(service.slug)}
              >
                <Plus className="size-3.5" />
                افزودن
              </Button>
            </li>
          ))}
          {results.length === 0 ? (
            <li className="px-3 py-4 text-center text-xs text-muted-foreground">
              نتیجه‌ای یافت نشد.
            </li>
          ) : null}
        </ul>
      ) : null}

      <ConfirmDeleteDialog
        open={pendingDelete !== null}
        busy={busy !== null}
        title="تایید حذف استعلام"
        description={
          pendingDelete
            ? `«${pendingDelete.label}» از این بخش حذف شود؟ این عملیات قابل بازگشت نیست.`
            : undefined
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void performDelete()}
      />
    </Card>
  );
}

function AdminInquirySections() {
  const [providers, setProviders] = useState<InquiryProviderData[]>([]);
  const [sections, setSections] = useState<InquirySectionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [providerRows, sectionRows] = await Promise.all([
        apiRequest<InquiryProviderData[]>("/admin/inquiries"),
        apiRequest<InquirySectionData[]>("/admin/inquiries/sections"),
      ]);
      setProviders(providerRows);
      setSections(sectionRows);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const services = useMemo<FlatService[]>(
    () =>
      providers.flatMap((provider) =>
        provider.services.map((service) => ({
          slug: service.slug,
          name: service.name,
          path: service.path,
          category: service.category,
          providerSlug: provider.slug,
          providerName: provider.name,
        })),
      ),
    [providers],
  );

  const providerOptions = providers.map((provider) => ({
    slug: provider.slug,
    name: provider.name,
  }));
  const sectionFor = (key: string) =>
    sections.find((section) => section.key === key) ?? EMPTY_SECTIONS[key];

  return (
    <PanelLayout
      variant="admin"
      title="بخش‌های استعلام"
      subtitle="مدیریت سرویس‌های هر بخش؛ استعلام‌ها به ترتیب نمایش اجرا می‌شوند"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <PageLoader />
      ) : (
        <div className="space-y-5">
          <SectionCard
            section={sectionFor("identity")}
            services={services}
            providers={providerOptions}
            icon={<ShieldCheck className="size-4 text-brand" />}
            onChanged={() => void load()}
          />

          <div className="grid gap-5 lg:grid-cols-2">
            <SectionCard
              section={sectionFor("phone")}
              services={services}
              providers={providerOptions}
              icon={<Phone className="size-4 text-brand" />}
              onChanged={() => void load()}
            />
            <SectionCard
              section={sectionFor("card")}
              services={services}
              providers={providerOptions}
              icon={<CreditCard className="size-4 text-brand" />}
              onChanged={() => void load()}
            />
          </div>

          <SectionCard
            section={sectionFor("license")}
            services={services}
            providers={providerOptions}
            icon={<BadgeCheck className="size-4 text-brand" />}
            onChanged={() => void load()}
          />
        </div>
      )}
    </PanelLayout>
  );
}

export default function AdminInquirySectionsPage() {
  return (
    <AdminGate>
      <AdminInquirySections />
    </AdminGate>
  );
}
