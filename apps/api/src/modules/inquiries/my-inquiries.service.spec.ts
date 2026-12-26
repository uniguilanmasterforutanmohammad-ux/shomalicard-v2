/// <reference types="jest" />

jest.mock("@nestjs/common", () => {
  class HttpException extends Error {}
  class BadRequestException extends HttpException {}
  class ForbiddenException extends HttpException {}
  class NotFoundException extends HttpException {}
  return {
    BadRequestException,
    ForbiddenException,
    Injectable: () => () => undefined,
    NotFoundException,
  };
});

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigService {},
}));

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

jest.mock("../payments/payping.service", () => ({
  PaypingService: class PaypingService {},
}));

jest.mock("../notifications/notifications.service", () => ({
  NotificationsService: class NotificationsService {},
}));

jest.mock("../business-access/business-access.service", () => ({
  BusinessAccessService: class BusinessAccessService {},
}));

jest.mock("../wallet/wallet.service", () => ({
  WalletService: class WalletService {},
}));

jest.mock("./inquiry-provider.service", () => ({
  InquiryProviderService: class InquiryProviderService {},
}));

import type { ConfigService } from "@nestjs/config";
import { WalletTransactionType } from "../../generated/prisma/client";
import type { PrismaService } from "../../common/prisma/prisma.service";
import type { WalletService } from "../wallet/wallet.service";
import { MyInquiriesService } from "./my-inquiries.service";

const pendingRequests = [
  { id: "req-1", type: "IDENTITY", price: 50000, status: "PENDING" },
  { id: "req-2", type: "SHAHKAR", price: 30000, status: "PENDING" },
];

function createService() {
  const prisma = {
    user: { findFirst: jest.fn() },
    inquiryRequest: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    inquiryService: { findMany: jest.fn().mockResolvedValue([]) },
    inquiryOrder: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn().mockResolvedValue([]),
  };
  const wallet = {
    getSettings: jest.fn(),
    getOrCreateWallet: jest.fn(),
    applyEntry: jest.fn(),
  };
  const auditLog = { record: jest.fn().mockResolvedValue(undefined) };
  const config = {
    get: () => undefined,
  } as unknown as ConfigService;
  const service = new MyInquiriesService(
    prisma as unknown as PrismaService,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    wallet as unknown as WalletService,
    auditLog as never,
    config,
  );
  const runOrder = jest.fn().mockResolvedValue({
    order: { id: "order-1" },
    results: [],
    overview: { identityVerified: true },
    mergedUserId: null,
  });
  (service as unknown as { runOrder: typeof runOrder }).runOrder = runOrder;
  prisma.user.findFirst.mockResolvedValue({
    id: "user-1",
    phone: "09120000000",
    fullName: "کاربر نمونه",
    nationalId: "0012345678",
    identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
  });
  prisma.inquiryRequest.findMany.mockResolvedValue(pendingRequests);
  prisma.inquiryOrder.findMany.mockResolvedValue([]);
  prisma.inquiryOrder.create.mockResolvedValue({
    id: "order-1",
    amount: 80000,
    status: "PENDING",
    reference: "INQ-1",
    invoiceNumber: "INV-1",
  });
  prisma.inquiryRequest.updateMany.mockResolvedValue({ count: 2 });
  return { service, prisma, wallet, auditLog, runOrder };
}

describe("MyInquiriesService.startPayment", () => {
  it("charges the wallet and runs the inquiries", async () => {
    const { service, prisma, wallet, runOrder } = createService();
    wallet.getSettings.mockResolvedValue({ isEnabled: true });
    wallet.getOrCreateWallet.mockResolvedValue({
      isActive: true,
      balance: 100000,
    });
    wallet.applyEntry.mockResolvedValue({ id: "tx-1" });

    const result = await service.startPayment("user-1", "wallet");

    expect(wallet.applyEntry).toHaveBeenCalledWith("user-1", -80000, {
      type: WalletTransactionType.USAGE_CHARGE,
      reference: "INQ-1",
      description: "پرداخت استعلام‌ها",
      gateway: "WALLET",
    });
    expect(prisma.inquiryOrder.update).toHaveBeenCalledWith({
      where: { id: "order-1" },
      data: { status: "PAID", paidAt: expect.any(Date), gateway: "WALLET" },
    });
    expect(runOrder).toHaveBeenCalledWith("order-1", "user-1");
    expect(result).toMatchObject({ mode: "wallet" });
  });

  it("releases the order when the wallet balance is insufficient", async () => {
    const { service, prisma, wallet, runOrder } = createService();
    wallet.getSettings.mockResolvedValue({ isEnabled: true });
    wallet.getOrCreateWallet.mockResolvedValue({
      isActive: true,
      balance: 10000,
    });
    wallet.applyEntry.mockRejectedValue(new Error("موجودی کیف پول کافی نیست"));

    await expect(service.startPayment("user-1", "wallet")).rejects.toThrow(
      "موجودی کیف پول کافی نیست",
    );

    expect(prisma.inquiryRequest.updateMany).toHaveBeenLastCalledWith({
      where: { orderId: "order-1" },
      data: { orderId: null },
    });
    expect(prisma.inquiryOrder.update).toHaveBeenLastCalledWith({
      where: { id: "order-1" },
      data: { status: "FAILED" },
    });
    expect(runOrder).not.toHaveBeenCalled();
  });

  it("rejects wallet payment when the wallet is disabled", async () => {
    const { service, wallet } = createService();
    wallet.getSettings.mockResolvedValue({ isEnabled: false });

    await expect(service.startPayment("user-1", "wallet")).rejects.toThrow(
      "کیف پول در حال حاضر غیرفعال است",
    );
    expect(wallet.applyEntry).not.toHaveBeenCalled();
  });

  it("rejects wallet payment until the national ID is verified", async () => {
    const { service, prisma, wallet, runOrder } = createService();
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      phone: "09120000000",
      fullName: "کاربر نمونه",
      nationalId: null,
      identityVerifiedAt: null,
    });
    wallet.getSettings.mockResolvedValue({ isEnabled: true });

    await expect(service.startPayment("user-1", "wallet")).rejects.toThrow(
      "کیف پول پس از تایید کد ملی فعال می‌شود",
    );
    expect(wallet.applyEntry).not.toHaveBeenCalled();
    expect(runOrder).not.toHaveBeenCalled();
  });
});

describe("MyInquiriesService.addIdentity", () => {
  function createIdentityService(user: {
    phone: string | null;
    identityVerifiedAt: Date | null;
  }) {
    const { service, prisma } = createService();
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      phone: user.phone,
      nationalId: null,
      identityVerifiedAt: user.identityVerifiedAt,
    });
    const getOverview = jest.fn().mockResolvedValue({ identityVerified: false });
    (service as unknown as { getOverview: typeof getOverview }).getOverview =
      getOverview;
    return { service, prisma, getOverview };
  }

  it("collects a mobile for email-only users and uses it for Shahkar", async () => {
    const { service, prisma } = createIdentityService({
      phone: null,
      identityVerifiedAt: null,
    });

    await service.addIdentity("user-1", {
      nationalCode: "0012345678",
      birthDate: "1370/01/01",
      phone: "09123456789",
    });

    expect(prisma.inquiryRequest.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          type: "SHAHKAR",
          input: expect.objectContaining({ mobile: "09123456789" }),
        }),
      ]),
    });
  });

  it("rejects email-only users without a mobile", async () => {
    const { service, prisma } = createIdentityService({
      phone: null,
      identityVerifiedAt: null,
    });

    await expect(
      service.addIdentity("user-1", {
        nationalCode: "0012345678",
        birthDate: "1370/01/01",
      }),
    ).rejects.toThrow("شماره موبایل برای استعلام شاهکار الزامی است");
    expect(prisma.inquiryRequest.createMany).not.toHaveBeenCalled();
  });

  it("keeps the account phone for users who already have one", async () => {
    const { service, prisma } = createIdentityService({
      phone: "09120000000",
      identityVerifiedAt: null,
    });

    await service.addIdentity("user-1", {
      nationalCode: "0012345678",
      birthDate: "1370/01/01",
      phone: "09199999999",
    });

    expect(prisma.inquiryRequest.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          type: "SHAHKAR",
          input: expect.objectContaining({ mobile: "09120000000" }),
        }),
      ]),
    });
  });
});
