"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Info,
  Loader2,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PanelTabs } from "@/components/layout/panel-tabs";
import { PostComposer } from "@/components/posts/post-composer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type BusinessPostCommentModerationData,
  type BusinessPostCommentsResponse,
  type BusinessDetailData,
  type BusinessPostData,
  type BusinessPostStatus,
  type BusinessPostsManageResponse,
} from "@/lib/api";
import { hasBusinessAccess } from "@/lib/business-permissions";
import { socialLinkList, type SocialLinkItem } from "@/lib/social";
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
  const [tab, setTab] = useState<"posts" | "comments">("posts");
  const [comments, setComments] = useState<BusinessPostCommentModerationData[]>(
    [],
  );
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentBusy, setCommentBusy] = useState<string | null>(null);
  const [verifiedLinks, setVerifiedLinks] = useState<SocialLinkItem[]>([]);
  const [verifiedPhones, setVerifiedPhones] = useState<string[]>([]);
  const canModerate = Boolean(
    data && hasBusinessAccess(data.access, "POSTS_MODERATE"),
  );

  const load = useCallback(async () => {
    setFetching(true);
    setError("");
    try {
      const [result, detail] = await Promise.all([
        apiRequest<BusinessPostsManageResponse>(
          `/businesses/mine/${id}/posts?pageSize=50`,
        ),
        apiRequest<BusinessDetailData>(`/businesses/mine/${id}`).catch(
          () => null,
        ),
      ]);
      setData(result);
      if (detail) {
        setVerifiedLinks(socialLinkList(detail.socialLinks));
        const phoneSet = new Set<string>();
        if (detail.phone) phoneSet.add(detail.phone);
        for (const phone of detail.phones ?? []) {
          if (phone) phoneSet.add(phone);
        }
        setVerifiedPhones(Array.from(phoneSet));
      }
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

  const loadComments = useCallback(async () => {
    setCommentsLoading(true);
    setError("");
    try {
      const result = await apiRequest<BusinessPostCommentsResponse>(
        `/businesses/mine/${id}/posts/comments?pageSize=50`,
      );
      setComments(result.items);
      setCommentsTotal(result.total);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setCommentsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (user && tab === "comments" && canModerate) {
      void loadComments();
    }
  }, [user, tab, canModerate, loadComments]);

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

  async function moderateComment(comment: BusinessPostCommentModerationData) {
    const nextStatus =
      comment.status === "VISIBLE" ? ("HIDDEN" as const) : ("VISIBLE" as const);
    setCommentBusy(comment.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/businesses/mine/${id}/posts/comments/${comment.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      setComments((current) =>
        current.map((item) =>
          item.id === comment.id ? { ...item, status: nextStatus } : item,
        ),
      );
      setNotice(
        nextStatus === "HIDDEN" ? "نظر مخفی شد." : "نظر نمایش داده شد.",
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setCommentBusy(null);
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

      {canModerate ? (
        <PanelTabs
          tabs={[
            { key: "posts", label: "پست‌ها", icon: FileText },
            { key: "comments", label: "نظرات", icon: MessageSquare },
          ]}
          value={tab}
          onChange={(key) => {
            setTab(key);
            setNotice("");
            setError("");
          }}
        />
      ) : null}

      {tab === "posts" ? (
        <>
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
                verifiedLinks={verifiedLinks}
                verifiedPhones={verifiedPhones}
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
        </>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>نظرات پست‌ها</CardTitle>
            <span className="text-xs text-muted-foreground">
              {fa(commentsTotal)} نظر
            </span>
          </CardHeader>
          <CardContent className="space-y-3">
            {commentsLoading ? (
              <div className="flex justify-center py-8 text-muted-foreground">
                <Loader2 className="size-5 animate-spin" />
              </div>
            ) : comments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                نظری برای پست‌های این کسب‌وکار ثبت نشده است.
              </p>
            ) : (
              comments.map((comment) => (
                <div
                  key={comment.id}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {comment.user.fullName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        روی پست: {comment.post.content}
                      </p>
                    </div>
                    <Badge
                      variant={
                        comment.status === "VISIBLE" ? "success" : "outline"
                      }
                    >
                      {comment.status === "VISIBLE" ? "نمایش" : "مخفی"}
                    </Badge>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                    {comment.body}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      {new Date(comment.createdAt).toLocaleDateString("fa-IR")}
                    </span>
                    <Button
                      size="sm"
                      variant={
                        comment.status === "VISIBLE" ? "outline" : "secondary"
                      }
                      loading={commentBusy === comment.id}
                      disabled={commentBusy !== null}
                      onClick={() => void moderateComment(comment)}
                    >
                      {comment.status === "VISIBLE" ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                      {comment.status === "VISIBLE" ? "مخفی کردن" : "نمایش"}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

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
