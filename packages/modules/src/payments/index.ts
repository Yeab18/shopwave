export const PAYMENTS_MODULE = 'payments' as const;

export {
  createPaymentIntentForCheckout,
  handleStripeEvent,
  verifyAndHandleStripeWebhook,
  confirmTestModeCheckout,
  adminRefundOrder,
  adminRefundOrderSchema,
  type CreatedIntentResult,
} from './service.js';

export { isRealStripeConfigured } from './stripe-client.js';
