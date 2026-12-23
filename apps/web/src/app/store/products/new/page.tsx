"use client";

import { StorePage } from "@/components/store/store-page";
import { ProductForm } from "@/components/store/product-form";

export default function NewProductPage() {
  return (
    <StorePage title="محصول جدید" subtitle="افزودن کالا به فروشگاه">
      <ProductForm />
    </StorePage>
  );
}
