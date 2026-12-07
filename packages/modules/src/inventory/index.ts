export const INVENTORY_MODULE = 'inventory' as const;

export {
  availableStock,
  reserveStockForCheckoutTx,
  commitReservationsForOrderTx,
  releaseReservationsForCheckoutTx,
  releaseExpiredReservations,
  adminListInventory,
  adminAdjustStock,
  adjustInventorySchema,
  type ReserveItemInput,
} from './service.js';
