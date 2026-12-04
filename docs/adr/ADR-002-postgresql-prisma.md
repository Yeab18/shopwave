# ADR-002: PostgreSQL 16 + Prisma ORM

- **Status**: Accepted
- **Date**: 2026-12-04

## Context

An ecommerce platform requires strong transactional integrity (preventing overselling during concurrent checkouts), database-level invariants (`CHECK` constraints on non-negative inventory, `UNIQUE` constraints on webhook events and SKUs), and typed end-to-end queries in TypeScript.

## Decision

Use **PostgreSQL 16** as the single source of truth paired with **Prisma ORM**:
- All monetary values are stored as integer minor units (`*_cents`) alongside an explicit ISO currency code (`currency`), never floating-point numbers.
- Critical invariants (`on_hand >= 0`, `reserved >= 0`, `reserved <= on_hand`, `quantity >= 1`) are enforced with database `CHECK` constraints in SQL migrations alongside application-level checks.
- Concurrency-critical paths (`inventory.reserve`, `payments.handleWebhook`) execute inside serializable/row-locked Prisma `$transaction` blocks.

## Consequences

- **Positive**: Strong schema typing across `packages/db`, `packages/modules`, and `apps/web`; clean versioned migrations verified in CI against a real PostgreSQL container.
- **Negative**: Prisma schema syntax does not natively express every `CHECK` constraint or partial index, so custom SQL statements are added directly into generated migration files.
