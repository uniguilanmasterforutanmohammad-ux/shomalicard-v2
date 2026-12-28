"use client";

import { ProfileForm } from "@/components/forms/profile-form";
import { PasskeysCard } from "@/components/dashboard/passkeys-card";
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
        <section id="security" className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">امنیت حساب</h2>
            <p className="text-sm text-muted-foreground">
              کلیدهای عبور و نشست‌های فعال
            </p>
          </div>
          <PasskeysCard />
          <SessionsCard />
        </section>
      </div>
    </PanelLayout>
  );
}
