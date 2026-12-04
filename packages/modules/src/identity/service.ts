import { VerificationTokenType } from '@shopwave/db';
import { AppError } from '@shopwave/shared';
import { mergeAnonymousCartToUser } from '../cart/index.js';
import { hashPassword, verifyPassword } from './password.js';
import {
  assertRateLimit,
  consumeRateLimit,
  resetRateLimitKey,
} from './rate-limit.js';
import {
  createPasswordResetTokenTx,
  createSessionRecord,
  createUserWithVerificationTx,
  deleteSessionByTokenHash,
  findActiveUserByEmail,
  findSessionWithUser,
  findValidVerificationToken,
  markEmailVerifiedTx,
  resetPasswordAndRevokeSessionsTx,
} from './repository.js';
import {
  EMAIL_VERIFY_TTL_HOURS,
  generateOpaqueToken,
  hashToken,
  PASSWORD_RESET_TTL_MINUTES,
  SESSION_TTL_DAYS,
} from './tokens.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  type AuthSession,
  type AuthUser,
} from './types.js';

function toAuthUser(user: {
  id: string;
  email: string;
  name: string | null;
  role: AuthUser['role'];
  emailVerifiedAt: Date | null;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    emailVerifiedAt: user.emailVerifiedAt,
  };
}

function sessionExpiry(): Date {
  return new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export async function registerUser(
  rawInput: { email: string; password: string; name: string },
  meta?: { ipAddress?: string; userAgent?: string; anonymousToken?: string },
): Promise<{
  user: AuthUser;
  sessionToken: string;
  verificationToken: string;
}> {
  if (meta?.ipAddress) {
    await assertRateLimit({
      key: `rl:register:${meta.ipAddress}`,
      limit: 10,
      windowSeconds: 900,
    });
  }

  const parsed = registerSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid registration details',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const existing = await findActiveUserByEmail(normalizedEmail);
  if (existing) {
    throw new AppError(
      'CONFLICT',
      'An account with this email already exists',
      409,
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const rawVerificationToken = generateOpaqueToken();
  const user = await createUserWithVerificationTx({
    email: normalizedEmail,
    name: parsed.data.name,
    passwordHash,
    verificationTokenHash: hashToken(rawVerificationToken),
    verificationExpiresAt: new Date(
      Date.now() + EMAIL_VERIFY_TTL_HOURS * 60 * 60 * 1000,
    ),
  });

  const sessionToken = generateOpaqueToken();
  await createSessionRecord({
    userId: user.id,
    tokenHash: hashToken(sessionToken),
    expiresAt: sessionExpiry(),
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
  });

  if (meta?.anonymousToken) {
    await mergeAnonymousCartToUser(meta.anonymousToken, user.id);
  }

  return {
    user: toAuthUser(user),
    sessionToken,
    verificationToken: rawVerificationToken,
  };
}

export async function loginUser(
  rawInput: { email: string; password: string },
  meta?: { ipAddress?: string; userAgent?: string; anonymousToken?: string },
): Promise<{ user: AuthUser; sessionToken: string }> {
  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid login credentials',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const ipKey = `rl:login:ip:${meta?.ipAddress ?? 'unknown'}`;
  const acctKey = `rl:login:acct:${normalizedEmail}`;

  await assertRateLimit({ key: ipKey, limit: 20, windowSeconds: 900 });

  const user = await findActiveUserByEmail(normalizedEmail);
  const valid =
    user?.passwordHash !== null &&
    user?.passwordHash !== undefined &&
    (await verifyPassword(parsed.data.password, user.passwordHash));

  if (!user || !valid) {
    const acctLimit = await consumeRateLimit({
      key: acctKey,
      limit: 5,
      windowSeconds: 900,
    });
    if (!acctLimit.allowed) {
      throw new AppError(
        'RATE_LIMITED',
        'Account temporarily locked due to repeated failed login attempts',
        429,
      );
    }
    throw new AppError('UNAUTHORIZED', 'Invalid email or password', 401);
  }

  await resetRateLimitKey(acctKey);

  const sessionToken = generateOpaqueToken();
  await createSessionRecord({
    userId: user.id,
    tokenHash: hashToken(sessionToken),
    expiresAt: sessionExpiry(),
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
  });

  if (meta?.anonymousToken) {
    await mergeAnonymousCartToUser(meta.anonymousToken, user.id);
  }

  return {
    user: toAuthUser(user),
    sessionToken,
  };
}

export async function getSessionByToken(
  rawSessionToken: string | undefined | null,
): Promise<AuthSession | null> {
  if (!rawSessionToken) return null;
  const session = await findSessionWithUser(hashToken(rawSessionToken));
  if (!session || session.expiresAt <= new Date() || session.user.deletedAt) {
    return null;
  }
  return {
    sessionId: session.id,
    user: toAuthUser(session.user),
    expiresAt: session.expiresAt,
  };
}

export async function logoutSession(
  rawSessionToken: string | undefined | null,
): Promise<void> {
  if (!rawSessionToken) return;
  await deleteSessionByTokenHash(hashToken(rawSessionToken));
}

export async function verifyEmailToken(rawInput: {
  token: string;
}): Promise<void> {
  const parsed = verifyEmailSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError('BAD_REQUEST', 'Invalid verification token', 400);
  }

  const record = await findValidVerificationToken(
    hashToken(parsed.data.token),
    VerificationTokenType.email_verification,
  );
  if (!record) {
    throw new AppError(
      'BAD_REQUEST',
      'Verification token is invalid or expired',
      400,
    );
  }

  await markEmailVerifiedTx(record.id, record.userId);
}

export async function requestPasswordReset(
  rawInput: { email: string },
  meta?: { ipAddress?: string },
): Promise<{ resetToken?: string }> {
  if (meta?.ipAddress) {
    await assertRateLimit({
      key: `rl:forgot:${meta.ipAddress}`,
      limit: 10,
      windowSeconds: 900,
    });
  }

  const parsed = forgotPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError('BAD_REQUEST', 'Valid email is required', 400);
  }

  const user = await findActiveUserByEmail(parsed.data.email);
  if (!user) {
    // Generic response prevents email enumeration
    return {};
  }

  const rawToken = generateOpaqueToken();
  await createPasswordResetTokenTx({
    userId: user.id,
    email: user.email,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(
      Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
    ),
  });

  return process.env.NODE_ENV === 'production' ? {} : { resetToken: rawToken };
}

export async function resetPasswordWithToken(rawInput: {
  token: string;
  password: string;
}): Promise<void> {
  const parsed = resetPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid password reset request',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const record = await findValidVerificationToken(
    hashToken(parsed.data.token),
    VerificationTokenType.password_reset,
  );
  if (!record) {
    throw new AppError(
      'BAD_REQUEST',
      'Reset token is invalid or expired',
      400,
    );
  }

  const newPasswordHash = await hashPassword(parsed.data.password);
  await resetPasswordAndRevokeSessionsTx({
    tokenId: record.id,
    userId: record.userId,
    newPasswordHash,
  });
}
