# Threat Model (STRIDE)

| Threat Category | Attack Vector / Scenario | Impact | Mitigation & Control |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Credential stuffing or session hijacking | Account takeover, unauthorized orders | `argon2id` password hashing, Redis-backed IP & account rate limiting/lockout, `HttpOnly` + `SameSite=Lax` + `Secure` cookies, generic auth error messages |
| **Tampering** | Client alters cart prices, discount totals, or checkout amount | Underpaying for goods | Server-authoritative cart reads and quote calculation; Stripe `PaymentIntent` amount computed strictly server-side from DB prices |
| **Tampering** | Spoofed Stripe webhook payload | Fraudulent paid orders | Cryptographic signature verification via `stripe.webhooks.constructEvent` using raw request body and `STRIPE_WEBHOOK_SECRET` |
| **Repudiation** | Admin denies changing order status, issuing refund, or adjusting stock | Loss of accountability | Append-only `audit_logs` table recording actor ID, role, action, target entity, diff metadata, IP, and `X-Request-Id` |
| **Information Disclosure** | PII or stack traces leaked in API responses or logs | Privacy breach, reconnaissance | Uniform `{ error: { code, message, requestId } }` responses; `pino` log redaction for tokens/passwords/emails; Zod server-only env validation |
| **Denial of Service** | Checkout inventory exhaustion attack (holding reservations) | Legitimate shoppers blocked from buying | Authenticated/rate-limited checkout starts, 15-minute reservation expiration (`expires_at`), BullMQ cleanup job releasing expired holds |
| **Elevation of Privilege** | Customer accesses `/api/v1/admin/*` or another user's order | Data breach, catalog tampering | Central RBAC guard (`customer`, `admin`, `super_admin`, `vendor`) + strict resource ownership checks (`userId === session.userId`) tested with negative cases |
