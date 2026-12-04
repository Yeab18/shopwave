export const CART_MODULE = 'cart' as const;

export {
  getCart,
  addCartItem,
  updateCartItemQuantity,
  removeCartItem,
  moveCartItemToWishlist,
  applyCartDiscount,
  clearCartDiscount,
  mergeAnonymousCartToUser,
  purgeExpiredCarts,
} from './service.js';

export { resolveCappedQuantity, computeMergedQuantity } from './rules.js';

export {
  MAX_LINE_QUANTITY,
  ANON_CART_TTL_DAYS,
  USER_CART_TTL_DAYS,
  addCartItemSchema,
  updateCartItemSchema,
  applyCartDiscountSchema,
  type CartActor,
  type CartLineDto,
  type CartDto,
} from './types.js';
