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
    Logger: class Logger {
      log() {}
      warn() {}
    },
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

import type { ConfigService } from "@nestjs/config";
import type { PrismaService } from "../../common/prisma/prisma.service";
import type { PaypingService } from "../payments/payping.service";
import { WalletService } from "./wallet.service";

const SETTINGS = {
  id: "default",
  isEnabled: true,
  minTopup: 10000,
  maxTopup: 50000000,
  maxBalance: 100000000,
};

const SENDER = {
  id: "sender",
  phone: "09120000001",
  email: null,
  fullName: "فرستنده نمونه",
  nationalId: "0012345679",
  identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
};

const RECIPIENT = {
  id: "recipient",
  phone: "09120000002",
  fullName: "گیرنده نمونه",
  nationalId: "1234567891",
  identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
};

function createService() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    user: {
      findUnique: jest.fn().mockResolvedValue({
        identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
        nationalId: "0012345679",
      }),
    },
    wallet: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    },
    walletTransaction: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
  };
  const prisma = {
    walletSetting: { findUnique: jest.fn().mockResolvedValue(SETTINGS) },
    wallet: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    walletTransaction: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
    },
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn().mockResolvedValue({
        fullName: "کاربر نمونه",
        phone: "09120000001",
        email: null,
      }),
    },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  const payping = { enabled: false };
  const auditLog = { record: jest.fn().mockResolvedValue(undefined) };
  const config = { get: () => undefined } as unknown as ConfigService;
  const service = new WalletService(
    prisma as unknown as PrismaService,
    payping as unknown as PaypingService,
    auditLog as never,
    config,
  );
  return { service, prisma, tx, auditLog };
}

describe("WalletService identity gate", () => {
  it("keeps the wallet inactive until the national ID is verified", async () => {
    const { service, prisma } = createService();
    prisma.wallet.findUnique.mockResolvedValue({
      id: "wallet-1",
      userId: "user-1",
      balance: 50000,
      isActive: true,
    });
    prisma.user.findFirst.mockResolvedValue({
      identityVerifiedAt: null,
      nationalId: null,
    });

    const overview = await service.getOverview("user-1");

    expect(overview.identityVerified).toBe(false);
    expect(overview.effectiveActive).toBe(false);
  });

  it("activates the wallet once the national ID is verified", async () => {
    const { service, prisma } = createService();
    prisma.wallet.findUnique.mockResolvedValue({
      id: "wallet-1",
      userId: "user-1",
      balance: 50000,
      isActive: true,
    });
    prisma.user.findFirst.mockResolvedValue({
      identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
      nationalId: "0012345679",
    });

    const overview = await service.getOverview("user-1");

    expect(overview.identityVerified).toBe(true);
    expect(overview.effectiveActive).toBe(true);
  });

  it("rejects top-ups for users without a verified national ID", async () => {
    const { service, prisma } = createService();
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      phone: "09120000001",
      email: null,
      fullName: "کاربر",
      nationalId: null,
      identityVerifiedAt: null,
    });

    await expect(service.requestTopup("user-1", 50000)).rejects.toThrow(
      "کیف پول پس از تایید کد ملی فعال می‌شود",
    );
  });
});

describe("WalletService transfer", () => {
  function setupTransfer(options?: {
    senderBalance?: number;
    recipientBalance?: number;
  }) {
    const { service, prisma, tx } = createService();
    const senderWallet = {
      id: "wallet-sender",
      userId: SENDER.id,
      balance: options?.senderBalance ?? 100000,
      isActive: true,
    };
    const recipientWallet = {
      id: "wallet-recipient",
      userId: RECIPIENT.id,
      balance: options?.recipientBalance ?? 0,
      isActive: true,
    };
    prisma.wallet.findUnique.mockImplementation(({ where }) =>
      Promise.resolve(
        where.userId === SENDER.id ? senderWallet : recipientWallet,
      ),
    );
    tx.wallet.findUniqueOrThrow.mockImplementation(({ where }) =>
      Promise.resolve(
        where.userId === SENDER.id ? senderWallet : recipientWallet,
      ),
    );
    prisma.user.findFirst.mockImplementation(({ where }) => {
      if (where.id === SENDER.id) {
        return Promise.resolve(SENDER);
      }
      if (where.nationalId === RECIPIENT.nationalId) {
        return Promise.resolve(RECIPIENT);
      }
      return Promise.resolve(null);
    });
    tx.walletTransaction.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: `tx-${data.reference}`, ...data }),
    );
    return { service, prisma, tx, senderWallet, recipientWallet };
  }

  it("looks up the recipient identity with a masked phone", async () => {
    const { service } = setupTransfer();

    const result = await service.lookupTransferRecipient(
      SENDER.id,
      RECIPIENT.nationalId,
    );

    expect(result).toEqual({
      found: true,
      recipient: {
        fullName: RECIPIENT.fullName,
        nationalId: RECIPIENT.nationalId,
        phoneMasked: "0912***02",
      },
    });
  });

  it("moves the amount atomically and records both ledger entries", async () => {
    const { service, tx } = setupTransfer();

    const result = await service.transfer(SENDER.id, {
      nationalId: RECIPIENT.nationalId,
      amount: 25000,
      expectedFullName: RECIPIENT.fullName,
      idempotencyKey: "abc-123",
    });

    expect(result.amount).toBe(25000);
    expect(result.senderBalanceAfter).toBe(75000);
    expect(result.recipient.fullName).toBe(RECIPIENT.fullName);
    expect(tx.walletTransaction.create).toHaveBeenCalledTimes(2);
    const entries = tx.walletTransaction.create.mock.calls.map(
      ([arg]: [{ data: { type: string; amount: number; reference: string } }]) =>
        arg.data,
    );
    expect(entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "TRANSFER_OUT",
          amount: -25000,
          reference: "WTR-IDABC123-OUT",
        }),
        expect.objectContaining({
          type: "TRANSFER_IN",
          amount: 25000,
          reference: "WTR-IDABC123-IN",
        }),
      ]),
    );
    expect(tx.wallet.update).toHaveBeenCalledTimes(2);
  });

  it("rejects a transfer to an unverified national ID", async () => {
    const { service, prisma } = setupTransfer();
    prisma.user.findFirst.mockImplementation(({ where }) => {
      if (where.id === SENDER.id) {
        return Promise.resolve(SENDER);
      }
      return Promise.resolve({ ...RECIPIENT, identityVerifiedAt: null });
    });

    await expect(
      service.transfer(SENDER.id, {
        nationalId: RECIPIENT.nationalId,
        amount: 25000,
      }),
    ).rejects.toThrow("حساب دریافت‌کننده احراز هویت نشده است");
  });

  it("rejects a transfer to the same national ID", async () => {
    const { service, prisma } = setupTransfer();
    prisma.user.findFirst.mockImplementation(({ where }) => {
      if (where.id === SENDER.id) {
        return Promise.resolve(SENDER);
      }
      return Promise.resolve(SENDER);
    });

    await expect(
      service.transfer(SENDER.id, {
        nationalId: SENDER.nationalId,
        amount: 25000,
      }),
    ).rejects.toThrow("انتقال به حساب خود امکان‌پذیر نیست");
  });

  it("rejects a transfer when the balance is insufficient", async () => {
    const { service } = setupTransfer({ senderBalance: 10000 });

    await expect(
      service.transfer(SENDER.id, {
        nationalId: RECIPIENT.nationalId,
        amount: 25000,
      }),
    ).rejects.toThrow("موجودی کیف پول کافی نیست");
  });

  it("rejects a transfer when the confirmed identity does not match", async () => {
    const { service } = setupTransfer();

    await expect(
      service.transfer(SENDER.id, {
        nationalId: RECIPIENT.nationalId,
        amount: 25000,
        expectedFullName: "نام اشتباه",
      }),
    ).rejects.toThrow("هویت دریافت‌کننده تأیید نشد");
  });
});
