# ADR-001: Modular Monolith over Microservices

- **Status**: Accepted
- **Date**: 2026-12-04

## Context

Shopwave needs strict domain separation across 13 capabilities (identity, catalog, inventory, cart, checkout, payments, orders, promotions, reviews, notifications, admin, pricing, vendors) while maintaining high development velocity, ACID transactions between orders/inventory/outbox, and low operational overhead.

## Decision

Build Shopwave as a **modular monolith** inside a Turborepo workspace:
- `apps/web` serves both the Next.js App Router UI and versioned REST APIs (`/api/v1`).
- `apps/worker` runs BullMQ background jobs and processes the transactional outbox.
- `packages/modules` isolates each domain behind a typed service contract enforced at lint time via `eslint-plugin-boundaries`.

## Consequences

- **Positive**: Single PostgreSQL transaction spans checkout session, stock reservation, order creation, and outbox event emission. Zero network serialization overhead between domain services. Simple CI and deployment.
- **Negative**: Requires discipline to prevent cross-module table imports; mitigated by automated ESLint boundary rules in CI.
- **Reversibility**: Each module has a self-contained service boundary, making future extraction into an independent service straightforward if traffic demands it.
