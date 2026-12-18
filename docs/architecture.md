# MeetingLab — System Architecture

MeetingLab is designed as a modular, layered Next.js App Router application so every infrastructure dependency—storage (Upstash Redis), payments (Mock Simulator / Xendit), and authentication—can be upgraded cleanly without rewriting UI components or domain rules.

---

## 1. Layered Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Presentation Layer (src/app/*, src/components/*)                        │
│ - Marketing site, Blueprint & Signal Motion, Booking Wizard,            │
│   Tenant Portal, Admin Console, Xendit Test Simulator, Demo Inbox       │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ Server Actions & Route Handlers
┌────────────────────────────────────▼────────────────────────────────────┐
│ Application Layer (src/server/actions/*, src/app/api/*)                 │
│ - Zod input validation, Auth guards, Rate limiting, Revalidation        │
└───────────┬────────────────────────┬────────────────────────┬───────────┘
            │                        │                        │
┌───────────▼──────────┐ ┌───────────▼──────────┐ ┌───────────▼──────────┐
│ Pure Domain Layer    │ │ PaymentProvider      │ │ Isolated Auth Module │
│ (src/domain/*)       │ │ (src/server/payments)│ │ (src/server/auth/*)  │
│ - Pricing & PPN 11%  │ │ - MockXenditProvider │ │ - bcrypt hashing     │
│ - WIB Availability   │ │ - XenditProvider     │ │ - HMAC cookie verify │
│ - Quota & Proration  │ │ - Shared Webhook     │ │ - Redis sessions     │
│ - ICS & IDR Format   │ │   Idempotency Engine │ │ - Sliding rate limit │
└──────────────────────┘ └───────────┬──────────┘ └───────────┬──────────┘
                                     │                        │
┌────────────────────────────────────▼────────────────────────▼───────────┐
│ Repository Layer (src/server/repositories/*)                            │
│ - Typed interfaces in interfaces.ts                                     │
│ - store-redis.ts  (@upstash/redis, SET NX holds, sorted sets, MULTI)    │
│ - store-memory.ts (Zero-config local fallback with identical semantics) │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Repository Pattern & Migrating to Postgres + Drizzle

All persistence goes exclusively through typed interfaces defined in `src/server/repositories/interfaces.ts`:
- `UserRepository`, `SessionRepository`, `CompanyRepository`, `PlanRepository`, `SubscriptionRepository`
- `LocationRepository`, `RoomRepository`, `HoldRepository`, `BookingRepository`
- `MailRepository`, `BillingRepository`, `NotificationRepository`, `LeadRepository`
- `WebhookEventRepository`, `DemoOutboxRepository`

### Migration Steps (Redis → Postgres + Drizzle ORM)
1. **Install Drizzle & Postgres driver:** `pnpm add drizzle-orm @neondatabase/serverless` (or `postgres`) and `pnpm add -D drizzle-kit`.
2. **Map Zod schemas to SQL tables:** Mirror entities in `src/domain/schemas/index.ts` as Drizzle tables in `src/server/db/schema.ts`. Add a Postgres `EXCLUDE USING gist` constraint on `(room_id, tsrange(start_at, end_at))` where `status IN ('confirmed', 'checked_in')` for database-enforced double-booking protection.
3. **Keep Redis for ephemeral locks & rate limits (recommended):** Continue using `HoldRepository` (`SET NX EX 600`) and `@upstash/ratelimit` on Redis, while implementing `store-drizzle.ts` for durable transactional records (`users`, `companies`, `subscriptions`, `bookings`, `mail_items`, `invoices`, `leads`).
4. **Swap factory:** Update `src/server/repositories/index.ts` to instantiate `createDrizzleRepositories()` when `DATABASE_URL` is configured. Zero Server Actions, domain functions, or UI components require changes.

---

## 3. Payment Provider Interface (`src/server/payments/*`)

`PaymentProvider` abstracts payment operations behind five methods:
- `createCheckout(input)`
- `createSubscription(input)`
- `cancelSubscription(externalPlanId)`
- `verifyWebhook(callbackTokenHeader)` (timing-safe comparison via `crypto.timingSafeEqual`)
- `parseWebhook(payload)`

Two implementations ship out of the box, selected via `PAYMENT_MODE`:
- **`PAYMENT_MODE=mock` (default):** `MockXenditProvider` renders `/pay/mock/[paymentId]` with QRIS (`qrcode`), Virtual Accounts, e-wallets, and card previews. Clicking *Simulate success*, *Simulate failure*, or *Let it expire* invokes the **exact same** `POST /api/webhooks/xendit` handler with a verified `x-callback-token` header.
- **`PAYMENT_MODE=xendit_test`:** `XenditProvider` calls Xendit's REST API (`POST /v2/invoices` for one-off checkout and `POST /recurring/plans` for subscriptions) using HTTP Basic Auth (`XENDIT_SECRET_KEY`).

All webhook deliveries pass through `processPaymentWebhookEvent()` in `src/server/payments/webhook-processor.ts`, guarded by `WebhookEventRepository.claimEventOnce(eventId)` for strict idempotency.

---

## 4. Isolated Auth Module & Upgrading to Better Auth / Clerk

All authentication code is isolated inside `src/server/auth/*` and `src/proxy.ts`:
- `password.ts`: `bcryptjs` hashing/verification.
- `cookie.ts`: Web Crypto HMAC-SHA256 cookie signing/verification (compatible with both Node and Edge).
- `session.ts`: `createRotatedSession`, `destroyCurrentSession`, `getCurrentAuth`, `requireAuth`, `requireTenant`, `requireAdmin`.
- `ratelimit.ts`: `@upstash/ratelimit` sliding window with in-memory fallback.

### Migration Steps (Custom Auth → Better Auth / Auth.js / Clerk)
1. Replace `getCurrentAuth()` in `src/server/auth/session.ts` with the provider's server session lookup (e.g., `auth.api.getSession({ headers })` for Better Auth or `currentUser()` for Clerk), mapping the returned user ID to `UserRepository.findById()`.
2. Update `src/proxy.ts` to validate the new provider's session cookie/middleware helper for `/portal/*` and `/admin/*`.
3. Swap the `/login` and `/register` form handlers—every Server Action and RSC page using `requireTenant()` / `requireAdmin()` continues working unchanged.

---

## 5. Internationalization (i18n) Readiness

All marketing and brand copy is organized into typed modules under `src/i18n/en/*` exposed through `getDictionary(locale)`. Adding Bahasa Indonesia later requires only adding `src/i18n/id/*` and passing the active locale cookie/segment into `getDictionary('id')`.

