"use client";

import { PanelLayout } from "@/components/layout/panel-layout";
import { Card } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import { useCurrentUser } from "@/lib/use-session";

export default function MessagesPage() {
  const { user, loading } = useCurrentUser();

  if (loading || !user) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="user"
      title="پیام‌ها"
      subtitle="گفت‌وگو با فروشندگان و کارفرمایان"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      <Card className="px-4 py-12 text-center text-sm text-muted-foreground">
        هنوز پیامی ندارید. پیام‌رسانی در نسخه بعدی فعال می‌شود.
      </Card>
    </PanelLayout>
  );
}
