"use client";

import { ProfileForm } from "@/components/forms/profile-form";
import { SessionsCard } from "@/components/dashboard/sessions-card";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Card, CardContent } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import { useCurrentUser } from "@/lib/use-session";

export default function ProfilePage() {
  const { user, loading } = useCurrentUser();

  if (loading || !user) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="user"
      title="پروفایل"
      subtitle="اطلاعات حساب خود را مدیریت کنید"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      <div className="space-y-6">
        <Card className="max-w-2xl">
          <CardContent>
            <ProfileForm user={user} />
          </CardContent>
        </Card>
        <SessionsCard />
      </div>
    </PanelLayout>
  );
}
