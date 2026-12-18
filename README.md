# MeetingLab — Central Jakarta Virtual Office & Meeting Room SaaS Demo

> *"The lab where Jakarta's deals get made."*
> **Your Jakarta address. Your meeting room. One login.**

MeetingLab is a production-quality demo web application built for Virtual Office and meeting room operators in **Central Jakarta (Jakarta Pusat)**—spanning fictional flagship hubs in **Menteng**, **Kebon Sirih**, and **Thamrin**.

Companies can pick a SaaS-style Virtual Office tier, book meeting rooms in 30-minute WIB slots, pay and auto-renew online via Xendit (or the built-in Xendit Test Simulator), and manage mail, booking quotas, invoices, team permissions, and domicile documents from a single Tenant Portal.

---

## Key Features

- **Public Marketing Site & "Blueprint & Signal" Motion System**
  - Interactive top-down SVG **Live Floorplan Hero** (Kebon Sirih L9) with pulsing room signals, live booking ticker, and hover/focus telemetry.
  - Self-drawing architectural blueprint grid, odometer **Monthly ↔ Yearly** price roll (2 months free), radar signal pulses, mail-drop animation, and full `prefers-reduced-motion` support.
  - Real-time WIB availability preview widget, 14 filterable meeting rooms (`/rooms` + `/rooms/[slug]`), Virtual Office comparison (`/virtual-office`), Central Jakarta transit map (`/locations`), and Tour Lead form (`/contact`).
- **3-Step Hourly Meeting Room Booking (`/book`)**
  - `Asia/Jakarta` (WIB) 08:00–20:00 schedule in 30-minute granularity (1-hour minimum) with click & drag multi-hour selection and horizontal 30-day mobile date scroller.
  - Exclusive **10-minute checkout slot holds** (`SET NX EX 600`) with live countdown timer and atomic confirmation to prevent double-booking.
  - Automatic 20% member rate, toggleable monthly plan quota deduction, hospitality/AV add-ons, transparent PPN 11%, and `.ics` calendar export.
- **Xendit Payments (`mock` & `xendit_test` modes)**
  - **Mock Xendit Simulator** (`/pay/mock/[paymentId]`): scannable demo QRIS (`qrcode`), Virtual Accounts (BCA, Mandiri, BNI, BRI), e-wallets (OVO, DANA, ShopeePay, GoPay), and test card.
  - *Simulate success*, *Simulate failure*, and *Let it expire* call the **exact same** `POST /api/webhooks/xendit` handler (timing-safe `x-callback-token` verification + Redis idempotency) used in `PAYMENT_MODE=xendit_test`.
- **Tenant Portal (`/portal/*`) + Floating Demo Inbox**
  - Dashboard with plan card, SVG meeting-hours quota ring, upcoming bookings, latest mail drop counter, and unpaid-invoice alerts.
  - Digital Mailroom (`/portal/mail`): filter by category/status, request 300 DPI PDF scans, dispatch GoSend forwarding (auto-added to Billing), schedule pickup, or archive.
  - Bookings (List & Calendar views, live reschedule, 24h free cancellation policy), Usage & Overage charts (Recharts), Billing (upgrade/downgrade proration preview, Pay now, printable HTML→PDF invoices, cancel retention flow), Printable Domicile Letters & Agreements, Team invites & booking permissions, and Settings.
  - Floating **Demo Inbox** displaying every transactional email (confirmations, receipts, mail alerts, password resets, team invites).
- **Admin Operations Console (`/admin/*`)**
  - **Today Board**: Gantt-style room timeline per hub in WIB, one-click Check-in, occupancy % cards, and an instant **Log Incoming Mail** form that pushes live notifications to tenants.
  - Tenants directory & detail inspector, Room rate editor & maintenance slot blocker, Leads pipeline, Revenue & Occupancy Recharts analytics, and **Demo Controls** (*Simulate next billing cycle*, *Simulate incoming mail*, *Generate week bookings*, *Reset demo data*).

---

## Screenshots

| Surface | Route | Highlights |
|---|---|---|
| Flagship Hero & Floorplan | `/` | Blueprint grid, interactive SVG Kebon Sirih floorplan, live WIB availability |
| 3-Step Room Booking | `/book` | Drag/click 30-min WIB grid, 10-min hold timer, quota toggle, PPN 11% |
| Xendit Test Simulator | `/pay/mock/[id]` | QRIS, BCA/Mandiri/BNI/BRI VA, OVO/DANA/GoPay, webhook triggers |
| Tenant Portal & Mailroom | `/portal` & `/portal/mail` | Quota ring, instant scan/GoSend forwarding, floating Demo Inbox |
| Admin Today Board | `/admin` | Gantt room schedule, check-in queue, instant mail logger, Recharts revenue |

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS v4 (`@theme` CSS tokens), Radix UI primitives, `lucide-react`, Plus Jakarta Sans & Geist Mono (`next/font`)
- **Motion:** `motion` (`motion/react`)
- **Data & Rate Limiting:** Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`) with automatic zero-config in-memory fallback
- **Forms & Validation:** Zod v4, React Hook Form
- **Time, Charts & QR:** `date-fns` + `date-fns-tz` (`Asia/Jakarta`), Recharts, `qrcode`
- **Testing:** Vitest (unit) + Playwright (E2E)

---

## Local Setup (Zero-Config — No Env Vars Required)

MeetingLab runs out of the box with **zero environment variables**. When Redis credentials are omitted, it automatically falls back to an in-memory repository seeded with 3 Central Jakarta locations, 14 rooms, 25 companies, ~200 bookings, ~120 mail items, ~80 invoices, and 15 leads.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo Accounts (also available as one-click buttons on `/login`)

| Role | Email | Password | Company / Plan |
|---|---|---|---|
| **Tenant Owner** | `tenant@meetinglab.demo` | `demo1234` | PT Nusantara Kreatif Digital (Business Plan, Kebon Sirih) |
| **Admin** | `admin@meetinglab.demo` | `demo1234` | MeetingLab Operations Console |

---

## Environment Variables

Copy `.env.example` to `.env.local` when connecting Upstash Redis or Xendit Test Mode:

```env
KV_REST_API_URL=
KV_REST_API_TOKEN=
BLOB_READ_WRITE_TOKEN=
PAYMENT_MODE=mock
XENDIT_SECRET_KEY=
XENDIT_CALLBACK_TOKEN=meetinglab-demo-callback-token
APP_URL=http://localhost:3000
SESSION_SECRET=change-me-in-production
CRON_SECRET=change-me-in-production
DEMO_MODE=true
```

### Connecting Upstash Redis on Vercel
1. Deploy the repository on Vercel and attach **Upstash for Redis** via the Vercel Marketplace (Storage tab).
2. Pull the injected `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables locally:
   ```bash
   vercel env pull .env.local
   ```
3. Seed Redis on demand:
   ```bash
   pnpm seed
   ```
4. Nightly demo resets are pre-configured in `vercel.json` at `0 20 * * *` UTC (**03:00 WIB**) calling `/api/cron/reset-demo` authenticated via `CRON_SECRET`.

### Connecting Vercel Blob for Room Photo Uploads
1. In your Vercel project → **Storage** → **Create Storage** → **Blob** (choose **Public** access) and attach it so `BLOB_READ_WRITE_TOKEN` is injected.
2. Pull into `.env.local` (`vercel env pull .env.local`) for local uploads.
3. Admins can now upload JPG/PNG/WebP/AVIF room photos in `/admin/rooms` straight to Vercel Blob CDN via `POST /api/admin/upload` (with automatic orphan cleanup on replace/delete). When `BLOB_READ_WRITE_TOKEN` is omitted locally, MeetingLab automatically falls back to browser-compressed uploads.

### Switching to Xendit Test Mode (`PAYMENT_MODE=xendit_test`)
1. In your [Xendit Dashboard](https://dashboard.xendit.co/) (Test Mode), create a Secret API Key with **Invoices** and **Recurring** write permissions and set `XENDIT_SECRET_KEY`.
2. Copy your **Webhook Verification Token** from *Settings → Developers → Webhooks* into `XENDIT_CALLBACK_TOKEN`.
3. Register your webhook endpoint URL in Xendit for **Invoices** (`invoice.paid`, `invoice.expired`) and **Recurring** (`recurring.cycle.succeeded`, `recurring.cycle.failed`, `recurring.cycle.retrying`):
   ```text
   https://<your-domain>/api/webhooks/xendit
   ```
4. Set `PAYMENT_MODE=xendit_test` and `APP_URL=https://<your-domain>`.

---

## Scripts

```bash
pnpm dev          # Start development server (zero-config in-memory or Redis)
pnpm build        # Production build
pnpm start        # Run production server
pnpm lint         # Run ESLint
pnpm typecheck    # Run TypeScript strict typecheck
pnpm test         # Run Vitest unit test suite
pnpm test:e2e     # Run Playwright end-to-end suite
pnpm seed         # Reset and re-seed active store
pnpm format       # Format with Prettier
```

---

## Architecture & Data Model Docs

- [Architecture & Migration Guide](docs/architecture.md) (Postgres/Drizzle & Auth upgrade paths)
- [Redis Data Model & Slot Hold Protocol](docs/data-model.md)
