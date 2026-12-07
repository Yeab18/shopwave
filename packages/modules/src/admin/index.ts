export const ADMIN_MODULE = 'admin' as const;

export {
  getAdminDashboardMetrics,
  listAuditLogs,
  type AdminDashboardMetricsDto,
  type AuditLogDto,
} from './service.js';
