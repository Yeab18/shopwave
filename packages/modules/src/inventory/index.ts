export const INVENTORY_MODULE = 'inventory' as const;

export {
  availableStock,
  reserveStockForCheckoutTx,
  commitReservationsForOrderTx,
  releaseReservationsForCheckoutTx,
  releaseExpiredReservations,
  type ReserveItemInput,
} from './service.js';
