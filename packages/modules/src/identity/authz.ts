import { AppError } from '@shopwave/shared';
import type { AuthSession, Role } from './types.js';

export function requireAuth(session: AuthSession | null): AuthSession {
  if (!session) {
    throw new AppError('UNAUTHORIZED', 'Authentication is required', 401);
  }
  return session;
}

export function requireRole(
  session: AuthSession | null,
  allowedRoles: readonly Role[],
): AuthSession {
  const authed = requireAuth(session);
  if (!allowedRoles.includes(authed.user.role)) {
    throw new AppError(
      'FORBIDDEN',
      'You do not have permission to perform this action',
      403,
    );
  }
  return authed;
}

export function requireOwnership(
  session: AuthSession | null,
  resourceOwnerId: string | null | undefined,
): AuthSession {
  const authed = requireAuth(session);
  if (
    authed.user.role === 'admin' ||
    authed.user.role === 'super_admin' ||
    (resourceOwnerId && authed.user.id === resourceOwnerId)
  ) {
    return authed;
  }
  throw new AppError(
    'FORBIDDEN',
    'You do not have access to this resource',
    403,
  );
}
