"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { OtpAuth } from "@/components/auth/otp-auth";
import { PageLoader } from "@/components/ui/page-loader";
import { panelPathForRole, useSession } from "@/lib/use-session";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useSession();

  useEffect(() => {
    if (!loading && user) {
      router.replace(panelPathForRole(user.role));
    }
  }, [loading, user, router]);

  if (loading || user) {
    return <PageLoader />;
  }

  return (
    <AuthShell
      title="ورود / ثبت‌نام"
      subtitle="با شماره موبایل ثبت‌نام و وارد شوید؛ ورود با ایمیل پس از ثبت ایمیل در پروفایل فعال می‌شود"
    >
      <OtpAuth defaultRole="USER" />
    </AuthShell>
  );
}
