# Rwanda E-Learning Subscription Backend

This repository implements a production-ready backend API for a Rwanda e-learning app with strict subscription rules and Paypack integration.

Key business rules (strict, no exceptions):
- New users get FULL FREE ACCESS for exactly 24 hours from signup.
- After 24 hours access is immediately revoked unless at least one successful 2000 RWF payment.
- Subscription: 2000 RWF every 14 days via Paypack (MTN MoMo / Airtel Money push).
- NO GRACE PERIOD: access ends precisely at free trial end or currentPeriodEnd when payments fail.
- No native recurring in Paypack: backend triggers push cashin every 14 days via cron.
- Daily quiz limit: 2 quizzes per calendar day (reset at midnight Africa/Kigali time).

Tech stack:
- Node.js 20+ / TypeScript
- Express.js
- Prisma ORM + PostgreSQL
- Zod for validation
- JWT for auth
- node-cron for scheduled charges
- Axios (raw HTTP) for Paypack calls

Files of interest:
- `prisma/schema.prisma` — database schema
- `src/index.ts` — server entry, webhook, cron
- `src/services/paypackService.ts` — Paypack token caching, cashin, webhook handler
- `src/routes/auth.ts` — signup
- `src/routes/subscription.ts` — status, start-payment, cancel
- `src/routes/quizzes.ts` — quiz attempt endpoint
- `src/middleware/auth.ts` — JWT protection
- `src/utils/validators.ts` — Zod schemas

Environment variables (see `.env.example`):
- `DATABASE_URL`, `PAYPACK_CLIENT_ID`, `PAYPACK_CLIENT_SECRET`, `JWT_SECRET`, `PORT`

Important notes on strict behavior:
- Free trial cutoff: `freeAccessUntil` is set to signup + 24h and enforced strictly.
- No-grace payment policy: if a payment fails or is not made by `currentPeriodEnd`, access ends immediately; the cron job will attempt charges but the system will not extend access past `currentPeriodEnd` without a successful payment.
- Retry behaviour: backend schedules retries (30 minutes) for failures, but access is not extended.

Setup (local dev):

1. Install dependencies (you can let npm pin exact versions):
```bash
npm install
```

2. Set env vars using `.env.example`.

3. Run Prisma migrations:
```bash
npx prisma migrate dev --name init
```

4. Start dev server:
```bash
npm run dev
```

API Overview:
- `POST /api/auth/signup` — { email, phone } → returns `token` and sets `freeAccessUntil`.
- `GET /api/subscription/status` — protected → returns `hasAccess`, `status`, `accessUntil`, `nextPaymentDue`, `isInFreeTrial`.
- `POST /api/subscription/start-payment` — protected, { phone } → initiates Paypack cashin, sets subscription to `PENDING_PAYMENT`.
- `POST /api/webhook/paypack` — public webhook for Paypack events; `cashin.success` marks subscription `ACTIVE` and sets period; `cashin.failed` increments retry and may set `EXPIRED` if initial payment failed after free trial.
- `POST /api/subscription/cancel` — protected → sets `cancelAtPeriodEnd=true`.
- `GET /api/quizzes/daily/attempt` — protected → enforces access and daily limit of 2 per Africa/Kigali day.

Security & Idempotency:
- Each cashin uses a unique `reference` stored in `subscription.lastTransactionRef` to match Paypack webhook events.
- Token caching for Paypack auth reduces repeated auth calls.

Next steps you may want me to do:
- Add unit tests and integration tests
- Implement SMS reminder integration
- Harden logging and add structured logging
