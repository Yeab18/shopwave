# Shopwave Architecture Specification

Shopwave is structured as a **modular monolith** deployed as a Next.js 15 application (`apps/web`) and a BullMQ background worker (`apps/worker`), backed by PostgreSQL 16 (Prisma), Redis 7, and Meilisearch.

## 1. Bounded Domain Modules (`packages/modules`)

Each module owns its domain concepts, database tables, Zod contracts, and service interface. Modules **must never** import another module's internal repository or query another module's tables directly—cross-module interaction happens strictly through exported service interfaces or persisted domain events via the transactional outbox.

| Module | Owned Tables | Public Service Responsibilities |
| :--- | :--- | :--- |
| `identity` | `users`, `addresses` | Registration, login, verification, password reset, authorization |
| `vendors` | `vendors`, `vendor_members` | Multi-vendor store profiles, onboarding status, payout metadata |
| `catalog` | `categories`, `products`, `product_images`, `variants` | Product & variant CRUD, hierarchical categories, publish lifecycle |
| `inventory` | `inventory_items`, `stock_reservations`, `stock_movements` | Transactional stock reservation, release, commit, admin adjustments |
| `cart` | `carts`, `cart_items` | Anonymous & user carts, price/stock validation, login merge |
| `pricing` | — | Deterministic minor-unit quote calculation (subtotal, discount, tax, shipping) |
| `promotions` | `discounts`, `discount_redemptions` | Promo code validation, stacking & usage limits, redemption |
| `checkout` | `checkout_sessions` | Checkout orchestration, 15-minute stock reservation TTL, quote lock |
| `payments` | `payments`, `refunds`, `webhook_events` | Stripe PaymentIntent creation, idempotent webhook processing, refunds |
| `orders` | `orders`, `order_items`, `order_status_history` | Order creation on confirmed payment, state machine transitions, invoices |
| `reviews` | `reviews` | Verified-purchase reviews, moderation, rating aggregates |
| `notifications` | — | Transactional email templates (Resend) & delivery retries |
| `admin` | `audit_logs` | Audit trail queries, sales & wishlist analytics, operational dashboards |

## 2. Internal Module Layering

1. **Interface (`apps/web/src/app/api/v1/**`, Server Actions)**: Parse & validate HTTP inputs with Zod, authenticate/authorize caller, call module service, attach `X-Request-Id`.
2. **Service (`packages/modules/src/<module>/service.ts`)**: Pure business rules, transactional orchestration, and outbox event emission.
3. **Repository (`packages/modules/src/<module>/repository.ts`)**: Prisma queries only; no business logic.
4. **Domain Types (`packages/modules/src/<module>/types.ts`)**: Zod schemas, branded IDs, and explicit error codes.

## 3. Order State Machine

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> paid : payment_intent.succeeded
    pending --> cancelled : expired / user_cancelled
    paid --> processing : admin_fulfil_start
    paid --> cancelled : admin_cancel
    paid --> refunded : admin_refund
    processing --> shipped : carrier_dispatched
    processing --> cancelled : admin_cancel
    processing --> refunded : admin_refund
    shipped --> delivered : delivery_confirmed
    delivered --> refunded : admin_refund
```

## 4. Transactional Outbox Pattern

When a service mutates state (e.g., `orders.createFromPayment` or `inventory.adjust`), it inserts an `OutboxEvent` inside the **same database transaction**. The BullMQ worker polls/processes pending outbox rows to send emails, sync search documents, and invalidate caches—guaranteeing at-least-once side-effect delivery without distributed 2PC.
