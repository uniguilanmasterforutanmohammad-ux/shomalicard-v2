"use client";

import { type ReactNode, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PageLoader } from "@/components/ui/page-loader";
import { apiRequest, type StoreAccessResponse } from "@/lib/api";
import { useCurrentUser } from "@/lib/use-session";

export function StorePage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { user, loading } = useCurrentUser();
  const [access, setAccess] = useState<StoreAccessResponse | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!user) {
      return;
    }
    let cancelled = false;
    apiRequest<StoreAccessResponse>("/store/access")
      .then((data) => {
        if (!cancelled) {
          setAccess(data);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setChecking(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!loading && !checking && user && !access?.hasAccess) {
      router.replace("/business");
    }
  }, [loading, checking, user, access, router]);

  if (loading || checking || !user) {
    return <PageLoader />;
  }

  if (!access?.hasAccess) {
    return <PageLoader />;
  }

  return (
    <PanelLayout
      variant="store"
      title={title}
      subtitle={subtitle}
      userName={user.fullName}
      roleLabel="مدیر فروشگاه"
    >
      {children}
    </PanelLayout>
  );
}
