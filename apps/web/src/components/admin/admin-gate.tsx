"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest, type AuthUser } from "@/lib/api";
import { PageLoader } from "../ui/page-loader";
import { AuthShell } from "../auth/auth-shell";
import { OtpAuth } from "../auth/otp-auth";

type Access = "checking" | "allowed" | "denied";

export function AdminGate({ children }: { children: React.ReactNode }) {
  const [access, setAccess] = useState<Access>("checking");

  useEffect(() => {
    let cancelled = false;
    apiRequest<AuthUser>("/users/me")
      .then((user) => {
        if (!cancelled) {
          setAccess(user.role === "ADMIN" ? "allowed" : "denied");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAccess("denied");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (access === "checking") {
    return <PageLoader />;
  }

  if (access === "denied") {
    return (
      <AuthShell
        title="ورود ادمین"
        subtitle="فقط شماره‌های ادمین مجاز هستند"
        footer={
          <span>
            ورود ادمین تنها برای حساب‌هایی با نقش ادمین امکان‌پذیر است.{" "}
            <Link href="/login" className="font-medium text-brand hover:underline">
              ورود کاربران
            </Link>
          </span>
        }
      >
        <OtpAuth
          defaultRole="ADMIN"
          onAuthenticated={() => setAccess("allowed")}
        />
      </AuthShell>
    );
  }

  return <>{children}</>;
}
