# Shopwave

[![CI](https://github.com/Yeab18/shopwave/actions/workflows/ci.yml/badge.svg)](https://github.com/Yeab18/shopwave/actions/workflows/ci.yml)

Production-grade, multi-vendor-ready ecommerce platform for **curated minimalist tech & desk gear** — built as a Next.js 15 modular monolith with PostgreSQL (Prisma), Redis/BullMQ, Stripe webhooks, transactional inventory reservations, and strict domain boundaries.

## Architecture

Shopwave follows a **modular monolith** architecture (`apps/web` + `apps/worker` + bounded domain modules in `packages/modules`), enforced via ESLint module boundary rules:

```text
Browser / PWA ──► Next.js 15 App Router (UI + /api/v1 REST + OpenAPI)
                        │
          ┌─────────────▼─────────────┐
          │   Domain Modules Layer    │
          │  identity · catalog ·     │
          │  inventory · cart ·       │
          │  pricing · promotions ·   │
          │  checkout · orders ·      │
          │  payments · reviews ·     │
          │  notifications · admin ·  │
          │  vendors                  │
          └──────┬─────────────┬──────┘
                 ▼             ▼
          PostgreSQL 16    Redis 7 / BullMQ
         (source of truth) (cache, rate limit, worker jobs)
```

## Tech Stack

- **Framework**: Next.js 15 (App Router, React 19, TypeScript strict mode)
- **Database & ORM**: PostgreSQL 16 + Prisma ORM
- **Queue & Cache**: Redis 7 + BullMQ (`apps/worker`)
- **UI & Design System**: Tailwind CSS + `@shopwave/ui` (documented in [DESIGN.md](./DESIGN.md))
- **Validation & API**: Zod + OpenAPI 3 (`/api/docs`)
- **Testing**: Vitest (unit & integration), Playwright (E2E + axe accessibility), k6 (load tests)
- **CI/CD**: GitHub Actions (lint, module boundaries, typecheck, Prisma validation, tests, build)

## Local Setup

```bash
# 1. Start infrastructure services (PostgreSQL, Redis, Meilisearch, Mailpit)
docker compose up -d

# 2. Install dependencies, configure env, and push schema + seed data
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed

# 3. Start web app and background worker
npm run dev
```

## Useful Commands

- `npm run lint` — ESLint + module boundary checks across all workspaces
- `npm run typecheck` — Strict TypeScript checks across all packages and apps
- `npm run test` — Unit tests via Vitest
- `npm run build` — Production Next.js & package builds

## Documentation

- [Architecture Specification](./docs/architecture.md)
- [Design System](./DESIGN.md)
- [Threat Model (STRIDE)](./docs/threat-model.md) & [Security Policy](./SECURITY.md)
- Architectural Decision Records:
  - [ADR-001: Modular Monolith over Microservices](./docs/adr/ADR-001-modular-monolith.md)
  - [ADR-002: PostgreSQL + Prisma ORM](./docs/adr/ADR-002-postgresql-prisma.md)
  - [ADR-003: Transactional Outbox & Stripe Webhooks](./docs/adr/ADR-003-outbox-and-stripe-webhooks.md)
