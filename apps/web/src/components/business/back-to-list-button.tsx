"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BackToListButton({
  fallback = "/businesses",
  className,
}: {
  fallback?: string;
  className?: string;
}) {
  const router = useRouter();

  useEffect(() => {
    try {
      if (sessionStorage.getItem("business-directory:last")) {
        sessionStorage.setItem("business-directory:restore", "1");
      }
    } catch {
      // Ignore storage failures.
    }
  }, []);

  function handleBack() {
    let target = fallback;
    try {
      const last = sessionStorage.getItem("business-directory:last");
      if (last) target = last;
      sessionStorage.setItem("business-directory:restore", "1");
    } catch {
      // Ignore storage failures; fall back to the default directory.
    }
    router.push(target);
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleBack}
      className={className}
    >
      <ArrowRight className="size-4" />
      بازگشت به لیست
    </Button>
  );
}
