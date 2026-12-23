"use client";

import { useParams } from "next/navigation";
import { StorePage } from "@/components/store/store-page";
import { ProductForm } from "@/components/store/product-form";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <StorePage title="ویرایش محصول" subtitle="به‌روزرسانی اطلاعات کالا">
      {id ? <ProductForm productId={id} /> : null}
    </StorePage>
  );
}
