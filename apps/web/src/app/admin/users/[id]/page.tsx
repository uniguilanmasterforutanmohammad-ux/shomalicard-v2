"use client";

import { useParams } from "next/navigation";
import { AdminGate } from "@/components/admin/admin-gate";
import { UserDetail } from "@/components/admin/user-detail";
import { PanelLayout } from "@/components/layout/panel-layout";

export default function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <AdminGate>
      <PanelLayout
        variant="admin"
        title="جزئیات کاربر"
        subtitle="مشاهده کامل اطلاعات و مدیریت وضعیت کاربر"
        userName="مدیر سامانه"
        roleLabel="ادمین"
      >
        {id ? <UserDetail userId={id} /> : null}
      </PanelLayout>
    </AdminGate>
  );
}
