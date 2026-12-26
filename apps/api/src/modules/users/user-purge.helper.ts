import type { Prisma } from "../../generated/prisma/client";

/**
 * Moves records that belong to the same person (matched by national ID) from
 * the temporary account onto the surviving account before the temporary user
 * is purged. Only conflict-free relations are moved; anything left behind is
 * removed by `purgeUser`.
 */
export async function reassignUserReferences(
  tx: Prisma.TransactionClient,
  fromUserId: string,
  toUserId: string,
): Promise<void> {
  await tx.business.updateMany({
    where: { ownerId: fromUserId },
    data: { ownerId: toUserId },
  });
  const targetStore = await tx.store.findUnique({
    where: { ownerId: toUserId },
    select: { id: true },
  });
  if (!targetStore) {
    await tx.store.updateMany({
      where: { ownerId: fromUserId },
      data: { ownerId: toUserId },
    });
  }
  await tx.payment.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });
  await tx.inquiryOrder.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });
  await tx.inquiryRequest.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });
  await tx.notification.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });
  await tx.outboundMessage.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });
  await tx.message.updateMany({
    where: { senderId: fromUserId },
    data: { senderId: toUserId },
  });
  await tx.message.updateMany({
    where: { receiverId: fromUserId },
    data: { receiverId: toUserId },
  });
  await tx.businessPost.updateMany({
    where: { createdById: fromUserId },
    data: { createdById: toUserId },
  });
  await tx.businessAdmin.updateMany({
    where: { invitedById: fromUserId },
    data: { invitedById: toUserId },
  });
  await tx.supportTicket.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });
  await tx.chatConversation.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });

  const memberships = await tx.businessMember.findMany({
    where: { userId: fromUserId },
    select: { id: true, businessId: true },
  });
  for (const membership of memberships) {
    const existing = await tx.businessMember.findUnique({
      where: {
        businessId_userId: {
          businessId: membership.businessId,
          userId: toUserId,
        },
      },
      select: { id: true },
    });
    if (existing) {
      await tx.businessMember.delete({ where: { id: membership.id } });
    } else {
      await tx.businessMember.update({
        where: { id: membership.id },
        data: { userId: toUserId },
      });
    }
  }
}

/**
 * Hard-deletes a user and every record that references them. Restrict
 * relations are removed explicitly; all other relations cascade in the
 * database. This frees unique fields (email, phone, national ID) for reuse.
 */
export async function purgeUser(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.businessAdmin.deleteMany({
    where: { OR: [{ userId }, { invitedById: userId }] },
  });
  await tx.businessPost.deleteMany({ where: { createdById: userId } });
  await tx.businessPostShare.deleteMany({ where: { userId } });
  await tx.inquiryRequest.deleteMany({ where: { userId } });
  await tx.inquiryOrder.deleteMany({ where: { userId } });
  await tx.verifiedContact.deleteMany({ where: { userId } });
  await tx.verifiedBankAccount.deleteMany({ where: { userId } });
  await tx.supportTicket.deleteMany({ where: { userId } });
  await tx.chatConversation.deleteMany({ where: { userId } });
  await tx.outboundMessage.deleteMany({ where: { userId } });
  await tx.user.delete({ where: { id: userId } });
}

type SoftDeletedUserFinder = {
  user: {
    findMany(args: {
      where: { deletedAt: { not: null } };
      select: { id: true };
    }): Promise<Array<{ id: string }>>;
  };
  $transaction<T>(
    callback: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T>;
};

/**
 * Hard-purges any user left behind with a `deletedAt` timestamp (legacy soft
 * deletes). Soft-deleted rows still occupy unique columns such as email, phone
 * and national ID, which blocks re-registration with a misleading "already
 * exists" error. Purging them frees those fields and removes all their data.
 */
export async function purgeSoftDeletedUsers(
  prisma: SoftDeletedUserFinder,
): Promise<number> {
  const stale = await prisma.user.findMany({
    where: { deletedAt: { not: null } },
    select: { id: true },
  });
  for (const { id } of stale) {
    await prisma.$transaction(async (tx) => {
      await purgeUser(tx, id);
    });
  }
  return stale.length;
}
