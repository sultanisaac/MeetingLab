# MeetingLab — Data Model & Redis Key Design

All monetary figures are stored as integer **Indonesian Rupiah (IDR)** (zero floating-point currency math). All booking dates and slot calculations operate strictly in **`Asia/Jakarta` (WIB, UTC+7)**. Every JSON payload conforms to Zod schemas in `src/domain/schemas/index.ts`.

---

## 1. Redis Key Schema

| Key Pattern | Redis Type | TTL / Score | Description |
|---|---|---|---|
| `meta:seeded` | String (`"1"`) | None | Indicates whether initial Central Jakarta demo seed completed |
| `meta:invoice:seq` | Counter (`INCR`) | None | Monotonic invoice & booking code sequence (`ML-INV-2026-XXXXXX`) |
| `user:{id}` | JSON | None | `User` entity (`role`, `companyId`, `permissions`, `notificationPrefs`) |
| `user:email:{email}` | String | None | Lowercase email → `userId` index |
| `users:all` | SET | None | Set of all user IDs |
| `users:company:{companyId}` | SET | None | Team member user IDs belonging to a company |
| `session:{token}` | JSON | `EX 604800` (7d) | Server-side session record (rotated on every login) |
| `reset:{token}` | String (`userId`) | `EX 1800` (30m) | One-time password reset token (delivered to Demo Inbox) |
| `company:{id}` | JSON | None | `Company` entity (`name`, `npwp`, `industry`, `addressLocationId`, `planId`, `domicileNumber`, `status`) |
| `companies:all` | SET | None | Set of all company IDs |
| `plan:{id}` | JSON | None | `Plan` catalog (`starter`, `business`, `enterprise`) |
| `plans:all` | SET | None | Set of plan IDs |
| `subscription:{id}` | JSON | None | `Subscription` entity (`cycle`, `status`, `currentPeriodStart/End`, `nextBillingDate`, `retryCount`) |
| `subscription:company:{companyId}` | String (`subId`) | None | Fast company → subscription lookup |
| `subscriptions:all` | SET | None | Set of all subscription IDs |
| `location:{id}` | JSON | None | Central Jakarta hub (`loc-menteng`, `loc-kebon-sirih`, `loc-thamrin`) |
| `locations:all` | SET | None | Set of location IDs |
| `room:{id}` | JSON | None | Room entity (`code`, `capacity`, `hourlyRateIdr`, `memberHourlyRateIdr`, `amenities`, `floorPosition`, `active`) |
| `rooms:all` | SET | None | Set of room IDs |
| `block:{roomId}:{yyyy-mm-dd}` | SET | None | Admin maintenance-blocked 30-min WIB slots (`"14:00"`, `"14:30"`, ...) |
| `hold:{roomId}:{yyyy-mm-dd}:{slot}` | String (JSON) | **`SET NX EX 600`** (10m) | Exclusive per-slot checkout lock preventing double-booking |
| `hold:record:{holdId}` | JSON | `EX 600` (10m) | Composite hold metadata listing all locked slots for clean release |
| `booking:{id}` | JSON | None | `Booking` record (`dateWib`, `startMinute`, `endMinute`, `quotaHoursApplied`, `taxIdr`, `totalIdr`, `status`) |
| `bookings:all` | ZSET | Score: `createdAt` ms | Global bookings ordered newest-first |
| `bookings:room:{roomId}:{yyyy-mm-dd}` | ZSET | Score: `startMinute` | Fast daily room availability & conflict checks |
| `bookings:date:{yyyy-mm-dd}` | ZSET | Score: `startMinute` | Powers Admin Today Gantt Board across all rooms |
| `bookings:company:{companyId}` | ZSET | Score: `createdAt` ms | Company booking ledger & monthly quota rollups |
| `bookings:user:{userId}` | ZSET | Score: `createdAt` ms | Guest & user booking history |
| `mail:{id}` | JSON | None | `MailItem` (`category`, `sender`, `subject`, `status`, `scanSummary`, `forwardAddress`, `forwardFeeIdr`) |
| `mail:all` | ZSET | Score: `receivedAt` ms | Global mail log |
| `mail:company:{companyId}` | ZSET | Score: `receivedAt` ms | Tenant portal mailroom feed |
| `invoice:{id}` | JSON | None | `Invoice` (`invoiceNumber`, `lineItems`, `subtotalIdr`, `taxIdr`, `totalIdr`, `status`, `paymentChannel`) |
| `invoices:all` | ZSET | Score: `createdAt` ms | Global billing ledger |
| `invoices:company:{companyId}` | ZSET | Score: `createdAt` ms | Company invoices feed |
| `invoices:user:{userId}` | ZSET | Score: `createdAt` ms | Guest booking invoices |
| `payment:mock:{paymentId}` | JSON | `EX 1800` (30m) | Active Mock Xendit Simulator session |
| `notif:user:{userId}` | LIST | Capped at 60 items | Real-time portal notification bell feed |
| `lead:{id}` / `leads:all` | JSON / ZSET | Score: `createdAt` ms | Public `/contact` tour inquiries |
| `xendit:event:{eventId}` | String (`"1"`) | **`SET NX EX 604800`** (7d) | Webhook idempotency guard ensuring at-most-once settlement |
| `demo:outbox` | LIST | Capped at 100 items | Captured emails shown in the floating **Demo Inbox** |

---

## 2. Double-Booking Prevention & Atomic Confirm Flow

1. **Availability read:** `GET /api/availability?roomId=...&date=YYYY-MM-DD` merges:
   - Confirmed/checked-in/completed bookings from `bookings:room:{roomId}:{date}`
   - Active holds from `MGET hold:{roomId}:{date}:08:00 ... 19:30`
   - Admin maintenance blocks from `block:{roomId}:{date}`
   - Current time in `Asia/Jakarta` (marking elapsed slots `past`).
2. **Checkout slot hold (`acquireBookingHoldAction`):**
   - Acquires every selected 30-minute slot using `SET hold:{roomId}:{date}:{slot} {payload} NX EX 600`.
   - If any slot fails `NX` (owned by another user), previously acquired keys in the batch are immediately rolled back (`DEL`) and the conflicting slot is reported.
3. **Atomic confirmation (`BookingRepository.confirmAtomically`):**
   - Triggered either immediately (when 100% covered by Virtual Office plan quota) or inside `POST /api/webhooks/xendit` on `invoice.paid`.
   - Verifies zero overlap against confirmed bookings on `bookings:room:{roomId}:{date}`, saves the confirmed booking and updates all sorted-set indexes + deletes the hold keys in a single `MULTI` transaction.
4. **Release on failure / expiry / cancel:**
   - Clicking "Release hold & edit", timer expiry, or receiving `invoice.failed` / `invoice.expired` deletes `hold:{roomId}:{date}:{slot}` immediately so slots reopen for other bookers.

---

## 3. Zero-Config In-Memory Mode

When `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_*`) are unset, `src/server/repositories/index.ts` automatically instantiates `createMemoryRepositories()` stored on `globalThis`, replicating `SET NX`, TTL expiration, sorted ordering, and idempotent event claims in memory and seeding the full Central Jakarta dataset on first request.

