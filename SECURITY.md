# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in Shopwave, please do not open a public GitHub issue. Email the maintainer or open a private GitHub Security Advisory on `Yeab18/shopwave`.

## Security Baseline

- **Authentication**: Passwords hashed with `argon2id`. Sessions stored in `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies.
- **Authorization**: Central policy checks on every Route Handler and Server Action; ownership verified for customer orders, addresses, carts, and wishlists.
- **Validation**: Every API boundary validates inputs with Zod schemas. Parameterized SQL via Prisma ORM.
- **Payments**: PCI SAQ A scope via Stripe Payment Element; no raw card data touches Shopwave servers. Totals computed exclusively server-side; webhooks verified by signature and deduplicated via `webhook_events`.
- **Headers**: Strict CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and HSTS in production.
- **Secrets**: Validated at boot via `@shopwave/config` (Zod). `.env` files are git-ignored and never committed.
