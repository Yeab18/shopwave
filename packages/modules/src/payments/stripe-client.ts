import Stripe from 'stripe';

let stripeInstance: Stripe | null = null;

export function isRealStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY;
  return Boolean(
    key &&
      key.startsWith('sk_') &&
      !key.includes('replace_me') &&
      !key.includes('placeholder'),
  );
}

export function getStripeClient(): Stripe | null {
  if (!isRealStripeConfigured()) return null;
  if (!stripeInstance) {
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY!);
  }
  return stripeInstance;
}
