export const NOTIFICATIONS_MODULE = 'notifications' as const;

export interface OutboxDispatchInput {
  id: string;
  type: string;
  payload: Record<string, unknown>;
}

/**
 * Dispatches transactional outbox events to Resend when configured, or returns a structured preview.
 */
export async function dispatchOutboxNotification(
  event: OutboxDispatchInput,
): Promise<{ delivered: boolean; channel: 'resend' | 'log' }> {
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? 'Shopwave <orders@shopwave.local>';
  const toEmail =
    typeof event.payload.email === 'string' ? event.payload.email : null;

  if (!resendKey || !toEmail) {
    return { delivered: true, channel: 'log' };
  }

  let subject = `Shopwave Notification (${event.type})`;
  let html = `<p>Event ${event.type} processed for order.</p>`;

  if (event.type === 'order.paid') {
    const orderNumber = String(event.payload.orderNumber ?? '');
    subject = `Order #${orderNumber} confirmed — Shopwave`;
    html = `<p>Thank you for your order <strong>#${orderNumber}</strong>. Your payment is confirmed and we are preparing your hardware for dispatch.</p>`;
  } else if (event.type === 'order.status_changed') {
    const orderNumber = String(event.payload.orderNumber ?? '');
    const toState = String(event.payload.to ?? '');
    subject = `Order #${orderNumber} is now ${toState} — Shopwave`;
    html = `<p>Your Shopwave order <strong>#${orderNumber}</strong> status updated to <strong>${toState}</strong>.</p>`;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend API error: ${res.status}`);
  }

  return { delivered: true, channel: 'resend' };
}
