export { canTransitionOrder, assertOrderTransition } from './state-machine.js';
export {
  createOrderFromCheckoutTx,
  listUserOrders,
  getOrderDetail,
  getOrderByCheckoutSession,
  transitionOrderStatusTx,
  type CheckoutLineSnapshot,
  type OrderSummaryDto,
  type OrderDetailDto,
} from './service.js';

export const ORDERS_MODULE = 'orders' as const;
