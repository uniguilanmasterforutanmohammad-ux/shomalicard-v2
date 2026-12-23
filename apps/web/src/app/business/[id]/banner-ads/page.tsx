"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BannerAdsPanel } from "@/components/business/banner-ads-panel";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { useCurrentUser } from "@/lib/use-session";

export default function BusinessBannerAdsPage({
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
      title="بنرهای تبلیغاتی"
      subtitle="ساخت و مدیریت بنرهای تبلیغاتی کسب‌وکار"
      userName={user.fullName}
      roleLabel="کسب‌وکار"
    >
      <div className="mb-4">
        <Link
          href={`/business/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          بازگشت به پنل کسب‌وکار
        </Link>
      </div>
      <BannerAdsPanel businessId={id} />
    </PanelLayout>
  );
}
