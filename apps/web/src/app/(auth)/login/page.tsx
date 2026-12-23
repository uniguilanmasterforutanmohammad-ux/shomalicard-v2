"use client";

import { useEffect } from "react";
import Link from "next/link";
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
      subtitle="با شماره موبایل یا ایمیل و کد تأیید وارد شوید"
      footer={
        <p>
          <Link href="/admin" className="font-medium text-brand hover:underline">
            ورود ادمین
          </Link>
        </p>
      }
    >
      <OtpAuth defaultRole="USER" />
    </AuthShell>
  );
}
