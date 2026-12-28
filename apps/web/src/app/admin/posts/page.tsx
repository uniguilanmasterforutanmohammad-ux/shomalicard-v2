"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MessageSquare,
  Settings,
  XCircle,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PanelTabs } from "@/components/layout/panel-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  apiRequest,
  type AdminPostCommentData,
  type AdminPostStats,
  type BusinessPostData,
  type BusinessPostSettings,
  type FeedPostsResponse,
} from "@/lib/api";
import { fa } from "@/lib/utils";

type AdminTab = "pending" | "all" | "comments" | "settings";

const statusLabels: Record<string, string> = {
  PENDING: "در انتظار تأیید",
  APPROVED: "تأییدشده",
  REJECTED: "ردشده",
  DRAFT: "پیش‌نویس",
  ARCHIVED: "بایگانی",
};

function AdminPosts() {
  const [tab, setTab] = useState<AdminTab>("pending");
  const [posts, setPosts] = useState<BusinessPostData[]>([]);
  const [stats, setStats] = useState<AdminPostStats | null>(null);
  const [comments, setComments] = useState<AdminPostCommentData[]>([]);
  const [settings, setSettings] = useState<BusinessPostSettings | null>(null);
  const [fetching, setFetching] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [rejectTarget, setRejectTarget] = useState<BusinessPostData | null>(
    null,
  );
  const [rejectReason, setRejectReason] = useState("");

  const loadStats = useCallback(async () => {
    try {
      const result = await apiRequest<AdminPostStats>("/admin/posts/stats");
      setStats(result);
    } catch {
      // Stats are non-critical.
    }
  }, []);

  const loadPosts = useCallback(async (statusFilter?: string) => {
    setFetching(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: "1", pageSize: "30" });
      if (statusFilter) {
        query.set("status", statusFilter);
      }
      if (search.trim()) {
        query.set("search", search.trim());
      }
      const result = await apiRequest<FeedPostsResponse>(
        `/admin/posts?${query.toString()}`,
      );
      setPosts(result.items);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, [search]);

  const loadComments = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const result = await apiRequest<{
        items: AdminPostCommentData[];
      }>("/admin/post-comments?page=1&pageSize=30");
      setComments(result.items);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const result = await apiRequest<BusinessPostSettings>(
        "/admin/post-settings",
      );
      setSettings(result);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (tab === "pending") {
      void loadPosts("PENDING");
    } else if (tab === "all") {
      void loadPosts();
    } else if (tab === "comments") {
      void loadComments();
    } else {
      void loadSettings();
    }
  }, [tab, loadPosts, loadComments, loadSettings]);

  async function review(
    postId: string,
    action: "approve" | "reject",
    reason?: string,
  ) {
    setBusy(postId);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/posts/${postId}/review`, {
        method: "PATCH",
        body: JSON.stringify({ action, reason }),
      });
      setRejectTarget(null);
      setRejectReason("");
      setNotice(action === "approve" ? "پست تأیید شد." : "پست رد شد.");
      await Promise.all([loadStats(), loadPosts(tab === "pending" ? "PENDING" : undefined)]);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function moderateComment(commentId: string, status: "VISIBLE" | "HIDDEN") {
    setBusy(commentId);
    setError("");
    try {
      await apiRequest(`/admin/post-comments/${commentId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setComments((current) =>
        current.map((item) =>
          item.id === commentId ? { ...item, status } : item,
        ),
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) {
      return;
    }
    setBusy("settings");
    setError("");
    setNotice("");
    try {
      const updated = await apiRequest<BusinessPostSettings>(
        "/admin/post-settings",
        {
          method: "PATCH",
          body: JSON.stringify({
            isEnabled: settings.isEnabled,
            autoApprove: settings.autoApprove,
            allowImages: settings.allowImages,
            maxImages: settings.maxImages,
            maxImageSizeKb: settings.maxImageSizeKb,
            maxContentLength: settings.maxContentLength,
            allowComments: settings.allowComments,
            allowShares: settings.allowShares,
          }),
        },
      );
      setSettings(updated);
      setNotice("تنظیمات ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="مدیریت پست‌های کسب‌وکار"
      subtitle="تأیید پست‌ها، بررسی نظرات و تنظیمات بخش فید"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-3 flex justify-end">
        <Link
          href="/admin/approvals?type=post"
          className="text-sm font-medium text-brand hover:underline"
        >
          مشاهده در صف تأییدها
        </Link>
      </div>
      <PanelTabs
        tabs={[
          { key: "pending", label: "در انتظار تأیید", icon: Clock },
          { key: "all", label: "همه پست‌ها", icon: FileText },
          { key: "comments", label: "نظرات", icon: MessageSquare },
          { key: "settings", label: "تنظیمات", icon: Settings },
        ]}
        value={tab}
        onChange={(key) => {
          setTab(key);
          setNotice("");
          setError("");
        }}
      />

      {stats ? (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">در انتظار</p>
            <p className="mt-1 text-lg font-bold text-warning">
              {fa(stats.pending)}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">تأییدشده</p>
            <p className="mt-1 text-lg font-bold text-success">
              {fa(stats.approved)}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">ردشده</p>
            <p className="mt-1 text-lg font-bold text-destructive">
              {fa(stats.rejected)}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">کل پست‌ها</p>
            <p className="mt-1 text-lg font-bold">{fa(stats.total)}</p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-xs text-muted-foreground">نظرات</p>
            <p className="mt-1 text-lg font-bold">{fa(stats.comments)}</p>
          </Card>
        </div>
      ) : null}

      {notice ? (
        <p className="mb-4 rounded-xl bg-success/15 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {(tab === "pending" || tab === "all") ? (
        <form
          className="mb-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void loadPosts(tab === "pending" ? "PENDING" : undefined);
          }}
        >
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="جست‌وجو در متن پست یا نام کسب‌وکار…"
          />
          <Button type="submit" variant="outline">
            جست‌وجو
          </Button>
        </form>
      ) : null}

      {fetching ? (
        <div className="flex justify-center py-16 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : tab === "settings" && settings ? (
        <Card>
          <CardHeader>
            <CardTitle>تنظیمات بخش پست‌ها</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSettings} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { key: "isEnabled", label: "فعال بودن کل بخش پست‌ها" },
                    { key: "autoApprove", label: "تأیید خودکار پست‌ها" },
                    { key: "allowImages", label: "اجازه ارسال تصویر" },
                    { key: "allowComments", label: "اجازه ثبت نظر" },
                    { key: "allowShares", label: "اجازه اشتراک‌گذاری" },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5 text-sm"
                  >
                    {item.label}
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--brand)]"
                      checked={settings[item.key]}
                      onChange={(event) =>
                        setSettings({
                          ...settings,
                          [item.key]: event.target.checked,
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="post-max-images">حداکثر تعداد تصویر</Label>
                  <Input
                    id="post-max-images"
                    type="number"
                    min={0}
                    max={10}
                    value={settings.maxImages}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        maxImages: Number(event.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="post-max-length">حداکثر طول متن</Label>
                  <Input
                    id="post-max-length"
                    type="number"
                    min={100}
                    max={10000}
                    value={settings.maxContentLength}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        maxContentLength: Number(event.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="post-max-image-size">
                    حداکثر حجم هر تصویر (کیلوبایت)
                  </Label>
                  <Input
                    id="post-max-image-size"
                    type="number"
                    min={100}
                    max={10240}
                    value={settings.maxImageSizeKb}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        maxImageSizeKb: Number(event.target.value),
                      })
                    }
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    تصاویر پیش از ذخیره به‌صورت خودکار به WebP تبدیل و فشرده
                    می‌شوند.
                  </p>
                </div>
              </div>
              <Button type="submit" loading={busy === "settings"}>
                ذخیره تنظیمات
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : tab === "comments" ? (
        <div className="space-y-3">
          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground">نظری ثبت نشده است.</p>
          ) : (
            comments.map((comment) => (
              <Card key={comment.id} className="p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {comment.user.fullName}
                    </span>{" "}
                    روی پست{" "}
                    <Link
                      href={`/posts/${comment.postId}`}
                      className="text-brand hover:underline"
                    >
                      {comment.post.business.name}
                    </Link>
                  </div>
                  <Badge
                    variant={
                      comment.status === "VISIBLE" ? "success" : "outline"
                    }
                  >
                    {comment.status === "VISIBLE" ? "نمایش" : "پنهان"}
                  </Badge>
                </div>
                <p className="whitespace-pre-line text-sm leading-7">
                  {comment.body}
                </p>
                <div className="mt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busy === comment.id}
                    onClick={() =>
                      void moderateComment(
                        comment.id,
                        comment.status === "VISIBLE" ? "HIDDEN" : "VISIBLE",
                      )
                    }
                  >
                    {comment.status === "VISIBLE" ? "پنهان کردن" : "نمایش دادن"}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {posts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              پستی برای نمایش وجود ندارد.
            </p>
          ) : (
            posts.map((post) => (
              <Card key={post.id} className="p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/businesses/${post.business.publicCode ?? post.business.slug}`}
                      className="text-sm font-semibold hover:underline"
                    >
                      {post.business.name}
                    </Link>
                    <Badge
                      variant={
                        post.status === "APPROVED"
                          ? "success"
                          : post.status === "REJECTED"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {statusLabels[post.status] ?? post.status}
                    </Badge>
                  </div>
                  <Link
                    href={`/posts/${post.id}`}
                    className="text-xs text-brand hover:underline"
                  >
                    مشاهده پست
                  </Link>
                </div>
                <p className="whitespace-pre-line text-sm leading-7">
                  {post.content}
                </p>
                {post.images.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {post.images.map((image) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={image}
                        src={image}
                        alt="تصویر پست"
                        width={112}
                        height={80}
                        loading="lazy"
                        decoding="async"
                        className="h-20 w-28 rounded-lg border border-border object-cover"
                      />
                    ))}
                  </div>
                ) : null}
                {post.status === "REJECTED" && post.rejectionReason ? (
                  <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    دلیل رد: {post.rejectionReason}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {post.status !== "APPROVED" ? (
                    <Button
                      size="sm"
                      loading={busy === post.id}
                      onClick={() => void review(post.id, "approve")}
                    >
                      <CheckCircle2 className="size-4" />
                      تأیید
                    </Button>
                  ) : null}
                  {post.status !== "REJECTED" ? (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setRejectTarget(post);
                        setRejectReason("");
                      }}
                    >
                      <XCircle className="size-4" />
                      رد کردن
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {rejectTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && busy === null) {
              setRejectTarget(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
            <h3 className="mb-2 font-semibold">رد کردن پست</h3>
            <p className="mb-3 text-xs text-muted-foreground">
              دلیل رد برای کسب‌وکار نمایش داده می‌شود.
            </p>
            <Textarea
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="مثلاً: محتوای پست نیاز به اصلاح دارد"
              maxLength={500}
            />
            <div className="mt-4 flex gap-2">
              <Button
                variant="danger"
                loading={busy === rejectTarget.id}
                onClick={() =>
                  void review(rejectTarget.id, "reject", rejectReason)
                }
              >
                رد کردن
              </Button>
              <Button
                variant="ghost"
                onClick={() => setRejectTarget(null)}
              >
                انصراف
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </PanelLayout>
  );
}

export default function AdminPostsPage() {
  return (
    <AdminGate>
      <AdminPosts />
    </AdminGate>
  );
}
