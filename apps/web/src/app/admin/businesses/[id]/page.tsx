"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ExternalLink,
  Loader2,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { SocialIcon } from "@/components/ui/social-icon";
import {
  apiRequest,
  type BusinessDetailData,
  type CategoryData,
  type CityData,
  type SocialLinks,
} from "@/lib/api";
import { socialLinkList } from "@/lib/social";

const statusMap: Record<
  BusinessDetailData["status"],
  { label: string; variant: "success" | "warning" | "danger" | "outline" }
> = {
  ACTIVE: { label: "تأییدشده", variant: "success" },
  PENDING: { label: "در انتظار", variant: "warning" },
  REJECTED: { label: "ردشده", variant: "danger" },
  SUSPENDED: { label: "غیرفعال", variant: "outline" },
};

const SOCIAL_FIELDS: Array<{ key: keyof SocialLinks; label: string }> = [
  { key: "instagram", label: "اینستاگرام" },
  { key: "telegram", label: "تلگرام" },
  { key: "whatsapp", label: "واتس‌اپ" },
  { key: "linkedin", label: "لینکدین" },
  { key: "youtube", label: "یوتیوب" },
  { key: "aparat", label: "آپارات" },
  { key: "eitaa", label: "ایتا" },
  { key: "bale", label: "بله" },
  { key: "website", label: "وب‌سایت" },
];

interface FormState {
  name: string;
  managerName: string;
  cityId: string;
  categoryId: string;
  phone: string;
  description: string;
  coverUrl: string;
  logoUrl: string;
  address: string;
  socialLinks: Record<string, string>;
}

const EMPTY: FormState = {
  name: "",
  managerName: "",
  cityId: "",
  categoryId: "",
  phone: "",
  description: "",
  coverUrl: "",
  logoUrl: "",
  address: "",
  socialLinks: {},
};

function AdminBusinessDetail({ id }: { id: string }) {
  const router = useRouter();
  const [business, setBusiness] = useState<BusinessDetailData | null>(null);
  const [cities, setCities] = useState<CityData[]>([]);
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [detail, cityList, categoryList] = await Promise.all([
        apiRequest<BusinessDetailData>(`/admin/businesses/${id}`),
        apiRequest<CityData[]>("/cities"),
        apiRequest<CategoryData[]>("/categories"),
      ]);
      setBusiness(detail);
      setCities(cityList);
      setCategories(categoryList);
      setRejectionReason(detail.rejectionReason ?? "");
      setForm({
        name: detail.name,
        managerName: detail.managerName ?? "",
        cityId: detail.city?.id ?? "",
        categoryId: detail.category?.id ?? "",
        phone: detail.phone ?? "",
        description: detail.description ?? "",
        coverUrl: detail.coverUrl ?? "",
        logoUrl: detail.logoUrl ?? "",
        address: detail.address ?? "",
        socialLinks: (detail.socialLinks ?? {}) as Record<string, string>,
      });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setSocial(key: string, value: string) {
    setForm((current) => ({
      ...current,
      socialLinks: { ...current.socialLinks, [key]: value },
    }));
  }

  async function save() {
    if (form.name.trim().length < 2) {
      setError("نام کسب‌وکار الزامی است");
      return;
    }
    if (form.managerName.trim().length < 2) {
      setError("نام مدیر الزامی است");
      return;
    }
    if (!form.cityId || !form.categoryId) {
      setError("شهر و دسته‌بندی الزامی است");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    const socialLinks = Object.fromEntries(
      Object.entries(form.socialLinks).filter(([, value]) => value.trim()),
    );
    const payload = {
      name: form.name.trim(),
      managerName: form.managerName.trim(),
      cityId: form.cityId,
      categoryId: form.categoryId,
      phone: form.phone.trim(),
      description: form.description.trim(),
      coverUrl: form.coverUrl,
      logoUrl: form.logoUrl,
      address: form.address.trim(),
      socialLinks,
    };
    try {
      await apiRequest(`/admin/businesses/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setNotice("تغییرات ذخیره شد.");
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function decide(status: "ACTIVE" | "REJECTED" | "SUSPENDED") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/businesses/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          ...(status === "REJECTED"
            ? { rejectionReason: rejectionReason.trim() || undefined }
            : {}),
        }),
      });
      await load();
      setNotice("وضعیت کسب‌وکار به‌روزرسانی شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeBusiness() {
    if (deleting) {
      return;
    }
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/businesses/${id}`, { method: "DELETE" });
      router.push("/admin/businesses");
    } catch (caught) {
      setError((caught as Error).message);
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (error || !business) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-destructive">{error || "کسب‌وکار یافت نشد"}</p>
        <Link
          href="/admin/businesses"
          className="mt-3 inline-flex items-center gap-1 text-sm text-brand hover:underline"
        >
          <ArrowRight className="size-4" />
          بازگشت به کسب‌وکارها
        </Link>
      </Card>
    );
  }

  const badge = statusMap[business.status];
  const socials = socialLinkList(business.socialLinks);

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link
              href="/admin/businesses"
              className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowRight className="size-3.5" />
              بازگشت به کسب‌وکارها
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold">{business.name}</h3>
              <Badge variant={badge.variant}>{badge.label}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              مالک: {business.owner?.fullName ?? "—"}
              {business.owner?.phone ? ` · ${business.owner.phone}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {business.status === "ACTIVE" ? (
              <Link
                href={`/businesses/${business.publicCode ?? business.slug}`}
                target="_blank"
              >
                <Button size="sm" variant="outline">
                  <ExternalLink className="size-4" />
                  صفحه عمومی
                </Button>
              </Link>
            ) : null}
            {business.status !== "ACTIVE" ? (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => void decide("ACTIVE")}
              >
                <Check className="size-4" />
                تأیید و انتشار
              </Button>
            ) : null}
            {business.status !== "SUSPENDED" ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void decide("SUSPENDED")}
              >
                <X className="size-4" />
                تعلیق
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              className="text-destructive"
              loading={deleting}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" />
              حذف کسب‌وکار
            </Button>
          </div>
        </div>
      </Card>

      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h4 className="mb-4 text-sm font-semibold">ویرایش اطلاعات</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="b-name">نام کسب‌وکار *</Label>
              <Input
                id="b-name"
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="b-manager">به مدیریت *</Label>
              <Input
                id="b-manager"
                value={form.managerName}
                onChange={(event) => update("managerName", event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="b-city">شهر *</Label>
              <Select
                id="b-city"
                value={form.cityId}
                onChange={(event) => update("cityId", event.target.value)}
              >
                <option value="">انتخاب شهر</option>
                {cities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="b-category">دسته‌بندی *</Label>
              <Select
                id="b-category"
                value={form.categoryId}
                onChange={(event) => update("categoryId", event.target.value)}
              >
                <option value="">انتخاب دسته‌بندی</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="b-phone">شماره تماس</Label>
              <Input
                id="b-phone"
                dir="ltr"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="b-address">آدرس</Label>
              <Input
                id="b-address"
                value={form.address}
                onChange={(event) => update("address", event.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="b-description">توضیحات</Label>
              <Textarea
                id="b-description"
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
              />
            </div>
            <ImageUpload
              label="کاور"
              value={form.coverUrl || null}
              onChange={(url) => update("coverUrl", url ?? "")}
            />
            <ImageUpload
              label="لوگو"
              value={form.logoUrl || null}
              onChange={(url) => update("logoUrl", url ?? "")}
            />
            {SOCIAL_FIELDS.map((field) => (
              <div key={field.key}>
                <Label
                  htmlFor={`b-social-${field.key}`}
                  className="flex items-center gap-2"
                >
                  <SocialIcon
                    name={field.key}
                    className="size-5"
                    iconClassName="size-3"
                  />
                  {field.label}
                </Label>
                <Input
                  id={`b-social-${field.key}`}
                  dir="ltr"
                  value={form.socialLinks[field.key] ?? ""}
                  onChange={(event) => setSocial(field.key, event.target.value)}
                />
              </div>
            ))}
          </div>
          <div className="mt-4">
            <Button
              type="button"
              onClick={() => void save()}
              loading={saving}
            >
              <Save className="size-4" />
              ذخیره تغییرات
            </Button>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h4 className="mb-3 text-sm font-semibold">پیش‌نمایش</h4>
            {business.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={business.coverUrl}
                alt={business.name}
                width={800}
                height={128}
                className="mb-3 h-32 w-full rounded-xl object-cover"
              />
            ) : null}
            <div className="flex items-center gap-2">
              {business.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={business.logoUrl}
                  alt="logo"
                  width={48}
                  height={48}
                  className="size-12 rounded-xl object-cover"
                />
              ) : null}
              <div>
                <p className="text-sm font-semibold">{business.name}</p>
                <p className="text-xs text-muted-foreground">
                  {business.managerName || "—"}
                </p>
              </div>
            </div>
            <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
              <div>شهر: {business.city?.name ?? "—"}</div>
              <div>دسته: {business.category?.name ?? "—"}</div>
              <div dir="ltr">تلفن: {business.phone ?? "—"}</div>
            </dl>
            {socials.length > 0 ? (
              <ul className="mt-3 space-y-1 text-xs">
                {socials.map((item) => (
                  <li key={item.key}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-brand hover:underline"
                    >
                      <SocialIcon
                        name={item.key}
                        className="size-5"
                        iconClassName="size-3"
                      />
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card className="p-5">
            <h4 className="mb-3 text-sm font-semibold">رد کردن با دلیل</h4>
            <Textarea
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="دلیل رد یا نیاز به اصلاح را بنویسید"
              className="min-h-20"
            />
            <Button
              type="button"
              variant="danger"
              className="mt-3 w-full"
              disabled={busy}
              onClick={() => void decide("REJECTED")}
            >
              <X className="size-4" />
              رد / نیاز به اصلاح
            </Button>
            {business.rejectionReason ? (
              <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                آخرین دلیل: {business.rejectionReason}
              </p>
            ) : null}
          </Card>
        </div>
      </div>
      <ConfirmDeleteDialog
        open={deleteOpen}
        busy={deleting}
        title="حذف کسب‌وکار"
        description="با حذف این کسب‌وکار، تمامی اطلاعات مرتبط با آن (پست‌ها، ادمین‌ها، پرداخت‌ها و...) برای همیشه حذف می‌شود. این عملیات قابل بازگشت نیست."
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void removeBusiness()}
      />
    </div>
  );
}

export default function AdminBusinessDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <AdminGate>
      <PanelLayout
        variant="admin"
        title="بررسی کسب‌وکار"
        subtitle="پیش‌نمایش، ویرایش و تأیید قبل از انتشار"
        userName="مدیر سامانه"
        roleLabel="ادمین"
      >
        {id ? <AdminBusinessDetail id={id} /> : null}
      </PanelLayout>
    </AdminGate>
  );
}
