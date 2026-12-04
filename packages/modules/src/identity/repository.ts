import { prisma, UserRole, VerificationTokenType } from '@shopwave/db';

export async function findActiveUserByEmail(email: string) {
  return prisma.user.findFirst({
    where: {
      email: email.toLowerCase(),
      deletedAt: null,
    },
  });
}

export async function createUserWithVerificationTx(params: {
  email: string;
  name: string;
  passwordHash: string;
  verificationTokenHash: string;
  verificationExpiresAt: Date;
}) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: params.email.toLowerCase(),
        name: params.name,
        passwordHash: params.passwordHash,
        role: UserRole.customer,
      },
    });

    await tx.verificationToken.create({
      data: {
        userId: user.id,
        type: VerificationTokenType.email_verification,
        tokenHash: params.verificationTokenHash,
        expiresAt: params.verificationExpiresAt,
      },
    });

    await tx.outboxEvent.create({
      data: {
        type: 'auth.verification_requested',
        payload: {
          userId: user.id,
          email: user.email,
        },
      },
    });

    return user;
  });
}

export async function createSessionRecord(params: {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
}) {
  return prisma.userSession.create({
    data: {
      userId: params.userId,
      tokenHash: params.tokenHash,
      expiresAt: params.expiresAt,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    },
  });
}

export async function findSessionWithUser(tokenHash: string) {
  return prisma.userSession.findUnique({
    where: { tokenHash },
    include: {
      user: true,
    },
  });
}

export async function deleteSessionByTokenHash(tokenHash: string) {
  await prisma.userSession.deleteMany({
    where: { tokenHash },
  });
}

export async function findValidVerificationToken(
  tokenHash: string,
  type: VerificationTokenType,
) {
  return prisma.verificationToken.findFirst({
    where: {
      tokenHash,
      type,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
}

export async function markEmailVerifiedTx(tokenId: string, userId: string) {
  await prisma.$transaction(async (tx) => {
    const now = new Date();
    await tx.verificationToken.update({
      where: { id: tokenId },
      data: { usedAt: now },
    });
    await tx.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: now },
    });
  });
}

export async function createPasswordResetTokenTx(params: {
  userId: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
}) {
  await prisma.$transaction(async (tx) => {
    await tx.verificationToken.create({
      data: {
        userId: params.userId,
        type: VerificationTokenType.password_reset,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
      },
    });
    await tx.outboxEvent.create({
      data: {
        type: 'auth.password_reset_requested',
        payload: {
          userId: params.userId,
          email: params.email,
        },
      },
    });
  });
}

export async function resetPasswordAndRevokeSessionsTx(params: {
  tokenId: string;
  userId: string;
  newPasswordHash: string;
}) {
  await prisma.$transaction(async (tx) => {
    await tx.verificationToken.update({
      where: { id: params.tokenId },
      data: { usedAt: new Date() },
    });
    await tx.user.update({
      where: { id: params.userId },
      data: { passwordHash: params.newPasswordHash },
    });
    await tx.userSession.deleteMany({
      where: { userId: params.userId },
    });
  });
}
