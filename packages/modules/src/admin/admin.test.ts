import { describe, expect, it } from 'vitest';
import { AppError } from '@shopwave/shared';
import { adminListProducts } from '../catalog/index.js';
import type { AuthSession } from '../identity/index.js';
import { adminListInventory } from '../inventory/index.js';
import { adminListOrders } from '../orders/index.js';
import { adminRefundOrder } from '../payments/index.js';
import { adminListDiscounts } from '../promotions/index.js';
import { getAdminDashboardMetrics, listAuditLogs } from './service.js';

describe('admin RBAC negative access-control checks', () => {
  const customerSession: AuthSession = {
    sessionId: 'sess-cust',
    expiresAt: new Date(Date.now() + 60_000),
    user: {
      id: 'cust-1',
      email: 'customer@shopwave.dev',
      name: 'Customer',
      role: 'customer',
      emailVerifiedAt: new Date(),
    },
  };

  const vendorSession: AuthSession = {
    ...customerSession,
    user: { ...customerSession.user, id: 'vend-1', role: 'vendor' },
  };

  it('rejects unauthenticated callers with 401 UNAUTHORIZED', async () => {
    for (const call of [
      () => getAdminDashboardMetrics(null),
      () => listAuditLogs(null),
      () => adminListProducts(null),
      () => adminListInventory(null),
      () => adminListOrders(null),
      () => adminListDiscounts(null),
      () => adminRefundOrder(null, '00000000-0000-0000-0000-000000000001', {}),
    ]) {
      await expect(call()).rejects.toMatchObject({
        code: 'UNAUTHORIZED',
        statusCode: 401,
      });
    }
  });

  it('rejects customer and vendor roles with 403 FORBIDDEN', async () => {
    for (const session of [customerSession, vendorSession]) {
      for (const call of [
        () => getAdminDashboardMetrics(session),
        () => listAuditLogs(session),
        () => adminListProducts(session),
        () => adminListInventory(session),
        () => adminListOrders(session),
        () => adminListDiscounts(session),
        () =>
          adminRefundOrder(session, '00000000-0000-0000-0000-000000000001', {}),
      ]) {
        await expect(call()).rejects.toBeInstanceOf(AppError);
        await expect(call()).rejects.toMatchObject({
          code: 'FORBIDDEN',
          statusCode: 403,
        });
      }
    }
  });
});
