import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${key}`;
}

const categories = [
  { slug: "real-estate", name: "املاک", icon: "Home" },
  { slug: "vehicles", name: "خودرو", icon: "Car" },
  { slug: "services", name: "خدمات", icon: "Wrench" },
  { slug: "jobs", name: "استخدام", icon: "Briefcase" },
  { slug: "digital", name: "کالای دیجیتال", icon: "Smartphone" },
  { slug: "home", name: "خانه و آشپزخانه", icon: "Sofa" },
  { slug: "restaurant", name: "رستوران و کافه", icon: "UtensilsCrossed" },
  { slug: "beauty", name: "آرایش و زیبایی", icon: "Scissors" },
  { slug: "health", name: "پزشکی و سلامت", icon: "Stethoscope" },
  { slug: "education", name: "آموزش", icon: "GraduationCap" },
];

const cities = [
  { slug: "rasht", name: "رشت", province: "گیلان" },
  { slug: "lahijan", name: "لاهیجان", province: "گیلان" },
  { slug: "anzali", name: "انزلی", province: "گیلان" },
  { slug: "astara", name: "آستارا", province: "گیلان" },
  { slug: "talesh", name: "تالش", province: "گیلان" },
  { slug: "rudsar", name: "رودسر", province: "گیلان" },
  { slug: "fuman", name: "فومن", province: "گیلان" },
  { slug: "sowmehsara", name: "صومعه‌سرا", province: "گیلان" },
  { slug: "tehran", name: "تهران", province: "تهران" },
];

async function main(): Promise<void> {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL ?? "",
  });
  const prisma = new PrismaClient({ adapter });

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, icon: category.icon },
      create: category,
    });
  }

  for (const city of cities) {
    await prisma.city.upsert({
      where: { slug: city.slug },
      update: { name: city.name, province: city.province },
      create: city,
    });
  }

  await prisma.user.upsert({
    where: { email: "admin@shomalicard.ir" },
    update: { phone: "09120000000" },
    create: {
      email: "admin@shomalicard.ir",
      phone: "09120000000",
      fullName: "مدیر سامانه",
      passwordHash: hashPassword("Admin@12345"),
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  await prisma.user.upsert({
    where: { phone: "09117818389" },
    update: { role: "ADMIN", status: "ACTIVE", deletedAt: null },
    create: {
      phone: "09117818389",
      fullName: "مدیر سامانه",
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  await prisma.storePackage.upsert({
    where: { slug: "store" },
    update: {
      name: "بسته مدیریت فروشگاه",
      description:
        "مدیریت کامل فروشگاه: ثبت محصول، انبارداری، ثبت سفارش و ارسال کالا.",
      price: 490000,
      durationDays: 30,
      isActive: true,
      sortOrder: 0,
      features: [
        "ثبت و مدیریت محصولات",
        "انبارداری و کنترل موجودی",
        "ثبت و پیگیری سفارش‌ها",
        "مدیریت ارسال و کد رهگیری",
        "پنل مدیریت اختصاصی فروشگاه",
      ],
    },
    create: {
      slug: "store",
      name: "بسته مدیریت فروشگاه",
      description:
        "مدیریت کامل فروشگاه: ثبت محصول، انبارداری، ثبت سفارش و ارسال کالا.",
      price: 490000,
      durationDays: 30,
      isActive: true,
      sortOrder: 0,
      features: [
        "ثبت و مدیریت محصولات",
        "انبارداری و کنترل موجودی",
        "ثبت و پیگیری سفارش‌ها",
        "مدیریت ارسال و کد رهگیری",
        "پنل مدیریت اختصاصی فروشگاه",
      ],
    },
  });

  await prisma.managementPackage.upsert({
    where: { slug: "tuition" },
    update: {
      name: "مدیریت شهریه",
      description:
        "مدیریت شهریه‌پردازان، ثبت کارت بانکی، ثبت پرداخت‌های ماهانه و صفحه عضویت اختصاصی.",
      price: 0,
      durationDays: 30,
      isActive: true,
      sortOrder: 0,
      features: [
        "مدیریت لیست شهریه‌پردازان",
        "ثبت کارت بانکی برای واریز",
        "ثبت پرداخت ماهانه و سوابق",
        "صفحه عضویت اختصاصی کسب‌وکار",
        "پنل اختصاصی عضو در حساب کاربری",
      ],
    },
    create: {
      slug: "tuition",
      name: "مدیریت شهریه",
      description:
        "مدیریت شهریه‌پردازان، ثبت کارت بانکی، ثبت پرداخت‌های ماهانه و صفحه عضویت اختصاصی.",
      price: 0,
      durationDays: 30,
      isActive: true,
      sortOrder: 0,
      features: [
        "مدیریت لیست شهریه‌پردازان",
        "ثبت کارت بانکی برای واریز",
        "ثبت پرداخت ماهانه و سوابق",
        "صفحه عضویت اختصاصی کسب‌وکار",
        "پنل اختصاصی عضو در حساب کاربری",
      ],
    },
  });

  await prisma.$disconnect();
}

void main();
