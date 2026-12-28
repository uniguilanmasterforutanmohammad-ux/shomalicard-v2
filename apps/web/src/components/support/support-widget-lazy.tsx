"use client";

import dynamic from "next/dynamic";

const SupportWidgetClient = dynamic(
  () =>
    import("@/components/support/support-widget").then(
      (mod) => mod.SupportWidget,
    ),
  { ssr: false },
);

export function SupportWidgetLazy() {
  return <SupportWidgetClient />;
}
