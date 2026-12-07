export const IDENTITY_MODULE = 'identity' as const;

export {
  registerUser,
  loginUser,
  getSessionByToken,
  logoutSession,
  verifyEmailToken,
  requestPasswordReset,
  resetPasswordWithToken,
} from './service.js';

export { requireAuth, requireRole, requireOwnership } from './authz.js';
export { hashPassword, verifyPassword } from './password.js';
export {
  SESSION_COOKIE_NAME,
  ANON_CART_COOKIE_NAME,
  SESSION_TTL_DAYS,
  ANON_CART_COOKIE_TTL_DAYS,
  generateOpaqueToken,
  hashToken,
} from './tokens.js';

export {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  type Role,
  type AuthUser,
  type AuthSession,
} from './types.js';
