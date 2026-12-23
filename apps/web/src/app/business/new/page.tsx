"use client";

import { BusinessWizard } from "@/components/business/business-wizard";
import { VerificationGate } from "@/components/inquiries/verification-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { Card, CardContent } from "@/components/ui/card";
import { useCurrentUser } from "@/lib/use-session";

export default function NewBusinessPage() {
  const { user, loading } = useCurrentUser();

  if (loading || !user) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="business"
      title="ساخت کسب‌وکار"
      subtitle="اطلاعات کسب‌وکار، کارت ویزیت و بیولینک را در سه مرحله تکمیل کنید"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <Card className="max-w-4xl">
        <CardContent>
          <VerificationGate>
            <BusinessWizard />
          </VerificationGate>
        </CardContent>
      </Card>
    </PanelLayout>
  );
}
