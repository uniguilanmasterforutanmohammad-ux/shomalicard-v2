"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { apiRequest, type MyInquiriesOverview } from "@/lib/api";
import { PageLoader } from "@/components/ui/page-loader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function useVerificationStatus(): {
  loading: boolean;
  verified: boolean;
} {
  const [state, setState] = useState({ loading: true, verified: false });
  useEffect(() => {
    let cancelled = false;
    apiRequest<MyInquiriesOverview>("/me/inquiries")
      .then((data) => {
        if (!cancelled) {
          setState({ loading: false, verified: data.identityVerified });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ loading: false, verified: false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

export function VerificationGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const { loading, verified } = useVerificationStatus();
  if (loading) {
    return <PageLoader />;
  }
  if (!verified) {
    return (
      <Card className="p-6 text-center">
        <ShieldAlert className="mx-auto size-8 text-warning" />
        <p className="mt-3 font-semibold">
          لطفاً ابتدا احراز هویت را تکمیل نمایید
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          برای استفاده از این بخش باید استعلام هویتی و شاهکار شما تایید شود.
        </p>
        <Link href="/dashboard/inquiries">
          <Button className="mt-4">رفتن به استعلامی‌های من</Button>
        </Link>
      </Card>
    );
  }
  return <>{children}</>;
}
