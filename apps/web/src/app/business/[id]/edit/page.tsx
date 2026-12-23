"use client";

import { use } from "react";
import { BusinessWizard } from "@/components/business/business-wizard";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { Card, CardContent } from "@/components/ui/card";
import { useCurrentUser } from "@/lib/use-session";

export default function EditBusinessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useCurrentUser();

  if (loading || !user) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="business"
      businessId={id}
      title="ویرایش کسب‌وکار"
      subtitle="پس از ذخیره، کسب‌وکار دوباره برای تأیید ادمین ارسال می‌شود"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <Card className="max-w-4xl">
        <CardContent>
          <BusinessWizard businessId={id} />
        </CardContent>
      </Card>
    </PanelLayout>
  );
}
