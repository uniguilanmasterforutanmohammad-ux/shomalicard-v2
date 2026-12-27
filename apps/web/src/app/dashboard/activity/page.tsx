"use client";

import { UserActivity } from "@/components/dashboard/user-activity";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { useCurrentUser } from "@/lib/use-session";

export default function DashboardActivityPage() {
  const { user, loading } = useCurrentUser();

  if (loading || !user) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="user"
      title="فعالیت‌های من"
      subtitle="کسب‌وکارها و پست‌هایی که پسندیده، ذخیره یا دنبال کرده‌اید"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      <UserActivity currentUserId={user.id} />
    </PanelLayout>
  );
}
