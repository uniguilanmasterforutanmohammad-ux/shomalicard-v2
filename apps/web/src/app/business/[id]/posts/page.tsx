"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Pencil,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PostComposer } from "@/components/posts/post-composer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type BusinessPostData,
  type BusinessPostStatus,
  type BusinessPostsManageResponse,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";
import { fa } from "@/lib/utils";

const statusMap: Record<
  BusinessPostStatus,
  { label: string; variant: "success" | "warning" | "danger" | "outline"; icon: typeof CheckCircle2 }
> = {
  DRAFT: { label: "پیش‌نویس", variant: "outline", icon: Pencil },
  PENDING: { label: "در انتظار تأیید", variant: "warning", icon: Clock },
  APPROVED: { label: "منتشرشده", variant: "success", icon: CheckCircle2 },
  REJECTED: { label: "ردشده", variant: "danger", icon: XCircle },
  ARCHIVED: { label: "بایگانی", variant: "outline", icon: XCircle },
};

export default function BusinessPostsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();
  const [data, setData] = useState<BusinessPostsManageResponse | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<BusinessPostData | null>(
    null,
  );

  const load = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const result = await apiRequest<BusinessPostsManageResponse>(
        `/businesses/mine/${id}/posts?pageSize=50`,
      );
      setData(result);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setFetching(false);
    }
  }, [id]);

  useEffect(() => {
    if (!user) {
      return;
    }
    void load();
  }, [user, load]);

  async function saveEdit(postId: string) {
    setBusy(postId);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/businesses/mine/${id}/posts/${postId}`, {
        method: "PATCH",
        body: JSON.stringify({ content: editContent }),
      });
      setEditingId(null);
      setNotice("پست ویرایش شد و برای بازبینی ارسال گردید.");
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!deleteTarget) {
      return;
    }
    const postId = deleteTarget.id;
    setBusy(postId);
    setError("");
    try {
      await apiRequest(`/businesses/mine/${id}/posts/${postId}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      setNotice("پست حذف شد.");
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (loading || !user || fetching) {
    return <PageLoader />;
  }

  if (error && !data) {
    return (
      <PanelLayout
        variant="business"
        businessId={id}
        title="پست‌های کسب‌وکار"
        userName={user.fullName}
        roleLabel="کسب‌وکار"
      >
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      </PanelLayout>
    );
  }

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="پست‌های کسب‌وکار"
      subtitle="خدمات و اخبار کسب‌وکار خود را در فید منتشر کنید"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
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

      {data && !data.postingEnabled ? (
        <div className="mb-5 flex items-start gap-2 rounded-xl bg-warning/15 px-3 py-2.5 text-xs leading-6 text-warning">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p>
            امکان انتشار پست برای اشتراک فعلی این کسب‌وکار فعال نیست. برای
            استفاده از این بخش، اشتراک خود را ارتقا دهید یا با پشتیبانی تماس
            بگیرید.{" "}
            <Link
              href={`/business/${id}/subscription`}
              className="font-semibold underline"
            >
              مدیریت اشتراک
            </Link>
          </p>
        </div>
      ) : null}

      {data && data.postingEnabled ? (
        <div className="mb-6">
          <PostComposer
            businessId={id}
            maxImages={data.maxImages}
            maxContentLength={data.maxContentLength}
            allowImages={data.allowImages}
            autoApprove={data.autoApprove}
            onCreated={() => {
              setNotice(
                data.autoApprove
                  ? "پست منتشر شد."
                  : "پست ثبت شد و پس از تأیید ادمین منتشر می‌شود.",
              );
              void load();
            }}
          />
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>فهرست پست‌ها</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!data || data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              هنوز پستی منتشر نکرده‌اید.
            </p>
          ) : (
            data.items.map((post) => {
              const status = statusMap[post.status];
              const StatusIcon = status.icon;
              const isEditing = editingId === post.id;
              return (
                <div
                  key={post.id}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={status.variant} className="gap-1">
                      <StatusIcon className="size-3.5" />
                      {status.label}
                    </Badge>
                    <div className="flex gap-2">
                      {!isEditing ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setEditingId(post.id);
                            setEditContent(post.content);
                          }}
                        >
                          <Pencil className="size-4" />
                          ویرایش
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy === post.id}
                        onClick={() => setDeleteTarget(post)}
                      >
                        {busy === post.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Trash2 className="size-4 text-destructive" />
                        )}
                        حذف
                      </Button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2">
                      <Textarea
                        value={editContent}
                        onChange={(event) =>
                          setEditContent(event.target.value)
                        }
                        maxLength={data?.maxContentLength ?? 2000}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          loading={busy === post.id}
                          onClick={() => void saveEdit(post.id)}
                        >
                          <Send className="size-4" />
                          ذخیره
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                        >
                          انصراف
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="whitespace-pre-line text-sm leading-7">
                      {post.content}
                    </p>
                  )}

                  {post.status === "REJECTED" && post.rejectionReason ? (
                    <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      دلیل رد: {post.rejectionReason}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span>{fa(post.likeCount)} پسند</span>
                    <span>{fa(post.commentCount)} نظر</span>
                    <span>{fa(post.shareCount)} اشتراک</span>
                    {post.images.length > 0 ? (
                      <span>{fa(post.images.length)} تصویر</span>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={busy !== null}
        title="تایید حذف پست"
        description="این پست از فید حذف می‌شود. ادامه می‌دهید؟"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </PanelLayout>
  );
}
