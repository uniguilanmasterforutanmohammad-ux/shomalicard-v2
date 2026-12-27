"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import {
  apiRequest,
  type BusinessCardData,
  type BusinessDetailData,
  type CategoryData,
  type CityData,
  type GeocodeData,
  type MyInquiriesOverview,
  type PayInquiriesResponse,
  type ReverseGeocodeData,
  type SocialLinks,
} from "@/lib/api";
import { LocationPicker } from "../map/location-picker";
import type { MapPoint } from "../map/neshan-map";
import { Button } from "../ui/button";
import { ImageUpload } from "../ui/image-upload";
import { Input, Label, Select, Textarea } from "../ui/input";
import { SocialIcon } from "../ui/social-icon";
import { cn, fa } from "@/lib/utils";

const STEPS = ["کسب‌وکار", "کارت ویزیت", "بیولینک"] as const;

// Sentinel values for the "request a new city/category" option in the selects.
const REQUEST_CITY = "__request_city__";
const REQUEST_CATEGORY = "__request_category__";

// When a user asks for a city that isn't listed yet, center the map on Tonekabon
// (the platform's home town) so they can still pick an exact address.
const TONEKABON_CENTER: MapPoint = { lat: 36.816807, lng: 50.87362 };

const SOCIAL_FIELDS: Array<{ key: keyof SocialLinks; label: string; placeholder: string }> = [
  { key: "instagram", label: "اینستاگرام", placeholder: "https://instagram.com/..." },
  { key: "telegram", label: "تلگرام", placeholder: "https://t.me/..." },
  { key: "whatsapp", label: "واتس‌اپ", placeholder: "https://wa.me/98912..." },
  { key: "linkedin", label: "لینکدین", placeholder: "https://linkedin.com/..." },
  { key: "youtube", label: "یوتیوب", placeholder: "https://youtube.com/@..." },
  { key: "aparat", label: "آپارات", placeholder: "https://aparat.com/..." },
  { key: "eitaa", label: "ایتا", placeholder: "https://eitaa.com/..." },
  { key: "bale", label: "بله", placeholder: "https://ble.ir/..." },
  { key: "website", label: "وب‌سایت", placeholder: "https://example.com" },
];

interface FormState {
  name: string;
  managerName: string;
  cityId: string;
  categoryId: string;
  requestedCityName: string;
  requestedCategoryName: string;
  description: string;
  coverUrl: string;
  logoUrl: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  socialLinks: Record<string, string>;
}

const EMPTY: FormState = {
  name: "",
  managerName: "",
  cityId: "",
  categoryId: "",
  requestedCityName: "",
  requestedCategoryName: "",
  description: "",
  coverUrl: "",
  logoUrl: "",
  address: "",
  latitude: null,
  longitude: null,
  socialLinks: {},
};

export function BusinessWizard({ businessId }: { businessId?: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [cities, setCities] = useState<CityData[]>([]);
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(Boolean(businessId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [overview, setOverview] = useState<MyInquiriesOverview | null>(null);
  const [selectedPhones, setSelectedPhones] = useState<string[]>([]);
  const [attachLicense, setAttachLicense] = useState(false);
  const [phoneModal, setPhoneModal] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneNotice, setPhoneNotice] = useState("");
  const [cityCenter, setCityCenter] = useState<MapPoint | null>(null);
  const pollRef = useRef<number | null>(null);

  const editing = Boolean(businessId);

  useEffect(() => {
    return () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiRequest<MyInquiriesOverview>("/me/inquiries")
      .then((data) => {
        if (!cancelled) setOverview(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (editing || !overview) {
      return;
    }
    const name = [overview.user.firstName, overview.user.lastName]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (!name) {
      return;
    }
    setForm((current) =>
      current.managerName.trim() ? current : { ...current, managerName: name },
    );
  }, [overview, editing]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<CityData[]>("/cities"),
      apiRequest<CategoryData[]>("/categories"),
    ])
      .then(([cityList, categoryList]) => {
        if (!cancelled) {
          setCities(cityList);
          setCategories(categoryList);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError((caught as Error).message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Center the location picker on the chosen city so the next step opens on it
  // instead of the default (Rasht).
  useEffect(() => {
    if (form.cityId === REQUEST_CITY) {
      setCityCenter(TONEKABON_CENTER);
      return;
    }
    const city = cities.find((entry) => entry.id === form.cityId);
    if (!city) {
      setCityCenter(null);
      return;
    }
    let cancelled = false;
    apiRequest<GeocodeData | null>(
      `/geo/geocode?address=${encodeURIComponent(city.name)}`,
    )
      .then((result) => {
        if (cancelled) {
          return;
        }
        setCityCenter(
          result && Number.isFinite(result.lat) && Number.isFinite(result.lng)
            ? { lat: result.lat, lng: result.lng }
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setCityCenter(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [form.cityId, cities]);

  useEffect(() => {
    if (!businessId) {
      return;
    }
    let cancelled = false;
    apiRequest<BusinessDetailData>(`/businesses/mine/${businessId}`)
      .then((business) => {
        if (cancelled) {
          return;
        }
        const links = (business.socialLinks ?? {}) as Record<string, string>;
        const requestedCityName = business.requestedCityName ?? "";
        const requestedCategoryName = business.requestedCategoryName ?? "";
        setForm({
          name: business.name,
          managerName: business.managerName ?? "",
          cityId: business.city?.id ?? (requestedCityName ? REQUEST_CITY : ""),
          categoryId:
            business.category?.id ??
            (requestedCategoryName ? REQUEST_CATEGORY : ""),
          requestedCityName,
          requestedCategoryName,
          description: business.description ?? "",
          coverUrl: business.coverUrl ?? "",
          logoUrl: business.logoUrl ?? "",
          address: business.address ?? "",
          latitude: business.latitude ?? null,
          longitude: business.longitude ?? null,
          socialLinks: links,
        });
        const phones = Array.isArray(business.phones)
          ? business.phones.filter((phone): phone is string => Boolean(phone))
          : [];
        setSelectedPhones(
          phones.length > 0 ? phones : business.phone ? [business.phone] : [],
        );
        setAttachLicense(Boolean(business.licenseVerifiedAt));
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError((caught as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setSocial(key: string, value: string) {
    setForm((current) => ({
      ...current,
      socialLinks: { ...current.socialLinks, [key]: value },
    }));
  }

  function togglePhone(phone: string) {
    setSelectedPhones((current) =>
      current.includes(phone)
        ? current.filter((item) => item !== phone)
        : [...current, phone],
    );
  }

  function stopPolling() {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  function startPhonePolling(target: string) {
    stopPolling();
    const startedAt = Date.now();
    pollRef.current = window.setInterval(async () => {
      if (Date.now() - startedAt > 5 * 60 * 1000) {
        stopPolling();
        setPhoneBusy(false);
        setPhoneNotice("زمان انتظار پرداخت به پایان رسید؛ در صورت پرداخت، صفحه را تازه کنید.");
        return;
      }
      try {
        const data = await apiRequest<MyInquiriesOverview>("/me/inquiries");
        setOverview(data);
        if (data.contacts.some((contact) => contact.phone === target)) {
          stopPolling();
          setSelectedPhones((current) =>
            current.includes(target) ? current : [...current, target],
          );
          setPhoneBusy(false);
          setPhoneModal(false);
          setNewPhone("");
          setPhoneNotice("");
        }
      } catch {
        // keep polling; transient network errors are ignored
      }
    }, 3000);
  }

  async function addPhoneAndPay() {
    const phone = newPhone.trim();
    if (!/^09\d{9}$/.test(phone)) {
      setPhoneNotice("شماره موبایل معتبر وارد کنید (مثال: 09123456789)");
      return;
    }
    const tab = window.open("about:blank", "_blank");
    setPhoneBusy(true);
    setPhoneNotice("");
    try {
      await apiRequest<MyInquiriesOverview>("/me/inquiries/phone", {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      const result = await apiRequest<PayInquiriesResponse>("/me/inquiries/pay", {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (result.mode === "gateway") {
        if (tab) {
          tab.location.href = result.paymentUrl;
        } else {
          window.location.assign(result.paymentUrl);
        }
        setPhoneNotice(
          "پرداخت را در تب جدید تکمیل کنید؛ پس از تایید، شماره به‌صورت خودکار اضافه می‌شود.",
        );
        startPhonePolling(phone);
        return;
      }
      tab?.close();
      setOverview(result.overview);
      setSelectedPhones((current) =>
        current.includes(phone) ? current : [...current, phone],
      );
      setPhoneBusy(false);
      setPhoneModal(false);
      setNewPhone("");
    } catch (caught) {
      tab?.close();
      setPhoneNotice((caught as Error).message);
      setPhoneBusy(false);
    }
  }

  const stepError = useMemo(() => {
    if (step === 0) {
      if (form.name.trim().length < 2) return "نام کسب‌وکار الزامی است";
      if (form.managerName.trim().length < 2) return "نام مدیر (به مدیریت) الزامی است";
      if (!form.cityId) return "انتخاب شهر الزامی است";
      if (form.cityId === REQUEST_CITY && form.requestedCityName.trim().length < 2) {
        return "نام شهر درخواستی را وارد کنید";
      }
      if (!form.categoryId) return "انتخاب دسته‌بندی الزامی است";
      if (
        form.categoryId === REQUEST_CATEGORY &&
        form.requestedCategoryName.trim().length < 2
      ) {
        return "نام دسته‌بندی درخواستی را وارد کنید";
      }
      if (selectedPhones.length === 0) {
        return "حداقل یک شماره موبایل تاییدشده را انتخاب کنید";
      }
    }
    return "";
  }, [step, form, selectedPhones]);

  function next() {
    if (stepError) {
      setError(stepError);
      return;
    }
    setError("");
    setStep((value) => Math.min(value + 1, STEPS.length - 1));
  }

  async function submit() {
    if (stepError) {
      setError(stepError);
      return;
    }
    setSaving(true);
    setError("");

    const socialLinks = Object.fromEntries(
      Object.entries(form.socialLinks).filter(([, value]) => value.trim()),
    );
    const phones = selectedPhones;
    const requestCity = form.cityId === REQUEST_CITY;
    const requestCategory = form.categoryId === REQUEST_CATEGORY;
    const requestedCityName = requestCity ? form.requestedCityName.trim() : "";
    const requestedCategoryName = requestCategory
      ? form.requestedCategoryName.trim()
      : "";
    const hasLocation = form.latitude !== null && form.longitude !== null;
    const payload = {
      name: form.name.trim(),
      managerName: form.managerName.trim(),
      ...(requestCity ? {} : { cityId: form.cityId }),
      ...(requestCategory ? {} : { categoryId: form.categoryId }),
      ...(requestedCityName ? { requestedCityName } : {}),
      ...(requestedCategoryName ? { requestedCategoryName } : {}),
      ...(hasLocation
        ? { latitude: form.latitude, longitude: form.longitude }
        : {}),
      ...(phones.length ? { phone: phones[0], phones } : {}),
      ...(attachLicense ? { attachLicense: true } : {}),
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
      ...(form.coverUrl ? { coverUrl: form.coverUrl } : {}),
      ...(form.logoUrl ? { logoUrl: form.logoUrl } : {}),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
      ...(Object.keys(socialLinks).length ? { socialLinks } : {}),
    };

    try {
      if (editing) {
        const updated = await apiRequest<BusinessCardData>(
          `/businesses/mine/${businessId}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          },
        );
        router.push(`/business/${updated.id}`);
      } else {
        const created = await apiRequest<BusinessCardData>("/businesses", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        router.push(`/business/${created.id}`);
      }
      router.refresh();
    } catch (caught) {
      setError((caught as Error).message);
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((label, index) => (
          <li
            key={label}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium sm:text-sm",
              index === step
                ? "border-brand bg-accent text-accent-foreground"
                : index < step
                  ? "border-success/40 text-success"
                  : "border-border text-muted-foreground",
            )}
          >
            {index < step ? <Check className="size-4" /> : <span>{index + 1}</span>}
            {label}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="name">نام کسب‌وکار *</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="مثال: دیجیتال شمالی"
            />
          </div>
          <div>
            <Label htmlFor="managerName">به مدیریت *</Label>
            <Input
              id="managerName"
              value={form.managerName}
              onChange={(event) => update("managerName", event.target.value)}
              placeholder="نام مدیر کسب‌وکار"
            />
          </div>
          <div>
            <Label htmlFor="city">شهر *</Label>
            <Select
              id="city"
              value={form.cityId}
              onChange={(event) => update("cityId", event.target.value)}
            >
              <option value="">انتخاب شهر</option>
              <option value={REQUEST_CITY}>درخواست افزودن شهر</option>
              {cities.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </Select>
            {form.cityId === REQUEST_CITY ? (
              <div className="mt-2">
                <Input
                  value={form.requestedCityName}
                  onChange={(event) =>
                    update("requestedCityName", event.target.value)
                  }
                  placeholder="نام شهر مورد نظر را تایپ کنید"
                  aria-label="نام شهر درخواستی"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  کسب‌وکار با همین نام ثبت می‌شود و پس از تأیید ادمین به فهرست
                  شهرها اضافه می‌گردد.
                </p>
              </div>
            ) : null}
          </div>
          <div>
            <Label htmlFor="category">دسته‌بندی *</Label>
            <Select
              id="category"
              value={form.categoryId}
              onChange={(event) => update("categoryId", event.target.value)}
            >
              <option value="">انتخاب دسته‌بندی</option>
              <option value={REQUEST_CATEGORY}>درخواست افزودن دسته‌بندی</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
            {form.categoryId === REQUEST_CATEGORY ? (
              <div className="mt-2">
                <Input
                  value={form.requestedCategoryName}
                  onChange={(event) =>
                    update("requestedCategoryName", event.target.value)
                  }
                  placeholder="نام دسته‌بندی مورد نظر را تایپ کنید"
                  aria-label="نام دسته‌بندی درخواستی"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  کسب‌وکار با همین دسته ثبت می‌شود و پس از تأیید ادمین به فهرست
                  دسته‌بندی‌ها اضافه می‌گردد.
                </p>
              </div>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label>شماره تماس *</Label>
                <p className="text-xs text-muted-foreground">
                  برای افزودن، روی شماره مورد نظر کلیک کنید (رنگ کارت تغییر
                  می‌کند)؛ کلیک دوباره آن را حذف می‌کند. فقط شماره‌های
                  استعلام‌شده قابل انتخاب هستند.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setPhoneNotice("");
                  setPhoneModal(true);
                }}
              >
                <Plus className="size-4" />
                افزودن شماره
              </Button>
            </div>
            {overview?.contacts.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {overview.contacts.map((contact) => {
                  const selected = selectedPhones.includes(contact.phone);
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => togglePhone(contact.phone)}
                      aria-pressed={selected}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-sm transition-colors",
                        selected
                          ? "border-brand bg-accent font-medium text-accent-foreground"
                          : "border-border bg-card text-foreground hover:border-brand hover:bg-accent/40",
                      )}
                    >
                      {selected ? (
                        <Check className="size-4 text-brand" />
                      ) : (
                        <Plus className="size-4 text-muted-foreground" />
                      )}
                      <span dir="ltr">{contact.phone}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
                هنوز شماره تاییدشده‌ای ندارید. با دکمهٔ «افزودن شماره» استعلام
                شاهکار را انجام دهید تا شماره در این فهرست قابل انتخاب شود.
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              {selectedPhones.length
                ? `${fa(selectedPhones.length)} شماره انتخاب شده است.`
                : "برای ادامه، حداقل یک شماره موبایل تاییدشده را انتخاب کنید."}
            </p>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="description">توضیحات</Label>
            <Textarea
              id="description"
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="کسب‌وکار شما چه کاری انجام می‌دهد؟"
            />
          </div>
          <div className="sm:col-span-2 rounded-xl border border-border p-3">
            {overview?.user.licenseVerifiedAt ? (
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-[var(--brand)]"
                  checked={attachLicense}
                  onChange={(event) => setAttachLicense(event.target.checked)}
                />
                <span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <BadgeCheck className="size-4 text-brand" />
                    افزودن گواهی شغلی تاییدشده به این کسب‌وکار
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    با فعال کردن این گزینه، تیک آبی اعتبار مجوز برای کسب‌وکار
                    نمایش داده می‌شود.
                  </span>
                </span>
              </label>
            ) : (
              <p className="text-xs text-muted-foreground">
                برای دریافت تیک آبی کسب‌وکار، ابتدا{" "}
                <a
                  href="/dashboard/inquiries"
                  className="text-brand hover:underline"
                >
                  استعلام اعتبار مجوز شغلی
                </a>{" "}
                را با موفقیت انجام دهید.
              </p>
            )}
          </div>
          <ImageUpload
            label="کاور کسب‌وکار"
            value={form.coverUrl || null}
            onChange={(url) => update("coverUrl", url ?? "")}
            className="sm:col-span-2"
          />
        </div>
      ) : null}

      {step === 1 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border p-4 sm:col-span-2">
            <LocationPicker
              value={{ lat: form.latitude, lng: form.longitude }}
              center={
                form.latitude === null || form.longitude === null
                  ? cityCenter
                  : null
              }
              onChange={(point) =>
                setForm((current) => ({
                  ...current,
                  latitude: point.lat,
                  longitude: point.lng,
                }))
              }
              onReverse={(result: ReverseGeocodeData) => {
                const next = result.address?.trim();
                if (!next) {
                  return;
                }
                setForm((current) => ({ ...current, address: next }));
              }}
            />
          </div>
          <ImageUpload
            label="لوگوی کارت ویزیت"
            value={form.logoUrl || null}
            onChange={(url) => update("logoUrl", url ?? "")}
          />
          <div>
            <Label htmlFor="address">آدرس</Label>
            <Textarea
              id="address"
              value={form.address}
              onChange={(event) => update("address", event.target.value)}
              placeholder="آدرس کامل کسب‌وکار"
            />
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_FIELDS.map((field) => (
            <div key={field.key}>
              <Label
                htmlFor={`social-${field.key}`}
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
                id={`social-${field.key}`}
                dir="ltr"
                value={form.socialLinks[field.key] ?? ""}
                onChange={(event) => setSocial(field.key, event.target.value)}
                placeholder={field.placeholder}
              />
            </div>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setStep((value) => Math.max(value - 1, 0))}
          disabled={step === 0 || saving}
        >
          <ArrowRight className="size-4" />
          مرحله قبل
        </Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" onClick={next}>
            مرحله بعد
            <ArrowLeft className="size-4" />
          </Button>
        ) : (
          <Button type="button" onClick={() => void submit()} loading={saving}>
            {editing
              ? "ذخیره و بازگشت به پنل"
              : "ساخت کسب‌وکار و ورود به پنل"}
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        پس از ثبت، کسب‌وکار برای بررسی ادمین ارسال می‌شود و تا زمان تأیید در
        صفحه عمومی نمایش داده نمی‌شود. هر ویرایش بعدی هم نیازمند تأیید مجدد است.
      </p>

      {phoneModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-semibold">افزودن شماره تماس با شاهکار</h3>
              <button
                type="button"
                onClick={() => {
                  if (!phoneBusy) {
                    setPhoneModal(false);
                  }
                }}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
                aria-label="بستن"
              >
                <X className="size-4" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              شماره جدید ابتدا با استعلام شاهکار تایید و سپس پرداخت می‌شود. پس
              از تایید، شماره به لیست شماره‌های تاییدشده شما اضافه می‌شود.
            </p>
            <div className="mt-3">
              <Label htmlFor="new-phone">شماره موبایل</Label>
              <Input
                id="new-phone"
                dir="ltr"
                inputMode="tel"
                value={newPhone}
                onChange={(event) => setNewPhone(event.target.value)}
                placeholder="09123456789"
              />
            </div>
            {phoneNotice ? (
              <p className="mt-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                {phoneNotice}
              </p>
            ) : null}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={phoneBusy}
                onClick={() => setPhoneModal(false)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                disabled={phoneBusy}
                onClick={() => void addPhoneAndPay()}
              >
                {phoneBusy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                ثبت و پرداخت
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
