# ADR-003: Transactional Outbox & Stripe Webhooks as Source of Truth

- **Status**: Accepted
- **Date**: 2026-12-04

## Context

Payment redirects in the browser are unreliable: users close tabs, lose mobile connectivity, or retry requests. Relying on client-side callbacks to create orders risks lost orders, duplicate orders, or orphaned inventory reservations.

## Decision

1. **Stripe Webhooks Decide Order Creation**: Checkout reserves stock for 15 minutes and creates a Stripe `PaymentIntent` with `checkout_id` metadata and an `Idempotency-Key`. An `Order` is created **only** when `POST /api/v1/webhooks/stripe` verifies Stripe's signature and processes `payment_intent.succeeded`.
2. **Webhook Idempotency**: Every received webhook inserts its `provider_event_id` into `webhook_events` (`UNIQUE (provider, provider_event_id)`). Replayed events are safely treated as no-ops.
3. **Transactional Outbox**: Order creation, reservation commit, discount redemption, and an `outbox_events` row (`order.paid`) commit in one PostgreSQL transaction. `apps/worker` dispatches confirmation emails and search index updates asynchronously.

## Consequences

- **Positive**: Zero lost or duplicate orders on client drop-off or webhook replay; exact consistency between `on_hand` inventory and confirmed orders.
- **Negative**: Slight eventual consistency (typically <1s) between payment confirmation and email/search updates.
