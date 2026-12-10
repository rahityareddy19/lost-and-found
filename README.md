# Lost & Found Detective

**Find what matters. Return what belongs.**

An AI-powered, privacy-first campus Lost & Found platform built with **Next.js 16 (App Router + TypeScript)**, **Tailwind CSS v4**, **Prisma ORM (SQLite default / PostgreSQL-ready)**, **Zod**, **Recharts**, and **Lucide Icons**.

---

## Chosen Vertical

**Campus & University Lost-and-Found Operations** — Built around three real campus personas:

- **Students who lost high-value or essential items** (laptops, ID cards, headphones, wallets) needing fast, trustworthy matching without exposing personal details publicly.
- **Student finders and volunteers** who want a safe way to log found items, seal private ownership clues, and arrange pickups at staffed campus hubs.
- **Campus Safety & Administrative Staff** who review borderline claims, moderate listings, manage Safe Handover Hubs, inspect agentic audit trails, and export compliance reports.

---

## Approach and Logic

Instead of a static bulletin board, **Lost & Found Detective** operates as an explainable, privacy-preserving multi-agent pipeline (`src/lib/agents/intelligence.ts` & `src/lib/agents/workflow.ts`):

1. **Intake Agent**: Classifies item categories, extracts keywords & structured `ItemAttribute` rows, detects missing fields, and suggests description improvements.
2. **Image Intelligence Agent**: Analyses uploaded images (`POST /api/uploads`) to extract tags, colors, brands, and a 16-dimensional visual signature vector. Automatically upgrades to **Google Gemini Vision (`gemini-2.5-flash`)** when `GEMINI_API_KEY` is configured, and falls back seamlessly to local deterministic analysis when offline.
3. **Matching Agent**: Evaluates lost vs. found candidates across 7 configurable weighted factors (`DEFAULT_MATCH_WEIGHTS`):
   - Image similarity (`30%`)
   - Category match (`15%`)
   - Color / brand / model (`15%`)
   - Description similarity (`15%`)
   - Time proximity (`10%`)
   - Campus geographic proximity via Haversine distance (`10%`)
   - Distinctive attributes (`5%`)
     All matches are clearly labeled **"AI-assisted"** and never auto-declare ownership.
4. **Verification Agent**: Generates challenge questions from the finder's sealed `privateVerification` notes (which are never returned to client APIs), scores claimant answers (`VERIFIED >= 70%`, `NEEDS_MANUAL_REVIEW 40–69%`, `NOT_VERIFIED < 40%`), enforces sliding-window rate limiting, and escalates uncertain claims to campus staff.
5. **Notification Agent**: Creates deduplicated in-app alerts and records simulated email/push dispatch events in `AuditLog`.
6. **Recovery Coordinator Agent**: Guides owner and finder through a 6-stage workflow (`MATCH_IDENTIFIED` -> `VERIFICATION_PENDING` -> `OWNERSHIP_VERIFIED` -> `HANDOVER_ARRANGED` -> `ITEM_RETURNED` -> `CASE_CLOSED`) with staffed Safe Hub recommendations and dual-party confirmation.
7. **Trust & Safety Agent**: Blocks external payment/scam phrasing and abuse in messaging, warns on raw PII leakage, enforces rate limits, and routes flagged reports to the Admin Safety queue.

---

## How the Solution Works

1. **Report Submission (`/report/lost`, `/report/found`)**: Multi-step wizards capture structured details, interactive campus map pins, multi-image uploads, and privacy preferences. Submitting immediately triggers Intake, Image, Matching, and Notification agents.
2. **Discovery & Match Center (`/browse`, `/items/[id]`, `/matches`)**: Users filter by category, location, color, brand, date range, distance, and match confidence. The AI Match Center displays side-by-side comparisons, explanation chips, expandable 7-factor score bars, and a live weight-tuning drawer.
3. **Private Verification (`/verify/[matchId]`)**: Claimants answer generated questions without seeing expected keywords; attempts are rate-limited and audited.
4. **Safe Messaging & Recovery (`/messages`, `/recovery`)**: Verified parties coordinate pickup at recommended Campus Safe Hubs (e.g., Main Campus Security Desk, Student Union) without exposing personal phone/email addresses, and confirm handover on both sides.
5. **Staff & Admin Console (`/admin`)**: Provides KPI metrics, Recharts analytics (by category, location, and weekly recovery trends), manual claim review, report moderation, manual report linking, location management, user role controls, audit logs, and CSV export (`/api/admin/export`).

---

## Assumptions Made

- **Advisory AI**: AI-assisted match scores and image tags guide human verification and never automatically grant ownership.
- **Zero-Config Demo Portability**: Local runs default to SQLite (`prisma/dev.db`) and auto-seed realistic demo personas/items if empty. On read-only serverless platforms like Vercel (when `DATABASE_URL` is unset), `src/lib/prisma.ts` atomically copies `prisma/template.db` into `/tmp/lfd-demo.db` for ephemeral demo usage, and `src/lib/storage.ts` uses inline base64 data URIs for uploaded images. For persistent multi-instance cloud deployments, switch `provider = "postgresql"` in `prisma/schema.prisma` and configure `DATABASE_URL`.
- **Optional External Integrations**: `GEMINI_API_KEY` (real Vision), Google SSO, and SMTP email/push notifications are abstracted so the full workflow works reliably without external API keys.

---

## Engineering Quality

### Architecture

- **Thin route handlers → services → agents → Prisma.** Every API route is wrapped in `withApiHandler` (`src/lib/api-helpers.ts`), validates input with Zod via `parseJsonBody`/`parseSearchParams`, applies a named budget from `RATE_LIMITS`, and delegates to a service (`src/lib/services/*`, `src/lib/match-service.ts`, `src/lib/admin/*`).
- **One domain vocabulary.** Roles, statuses, agent names and limits live in `src/lib/constants.ts`; authorization rules in `src/lib/policy.ts`; match/verification/recovery transitions in the pure, unit-tested `src/lib/state-machines.ts`.
- **Shared UI building blocks.** Accessible primitives in `src/components/ui/*`, a typed `apiFetch` client (`src/lib/api-client.ts`) and shared DTOs (`src/types/*`). The lost/found wizards share one config-driven implementation that validates with the _same_ Zod schemas as the server.

### Security

- Typed `HttpError`s; 500 responses never leak internal messages (server logs carry an `errorId`).
- Object-level authorization on every match, verification, recovery, message and report endpoint (owner / participant / staff policies); admin actions are tenant-scoped, audit-logged, and protect the last active administrator.
- CSRF defence in `src/proxy.ts` (Origin / `Sec-Fetch-Site` checks on state-changing `/api` calls) plus `SameSite=Lax`, `HttpOnly`, `Secure` session cookies signed with HMAC-SHA256 and schema-validated on read.
- Strict security headers (CSP, `frame-ancestors 'none'`, HSTS, nosniff, Referrer-Policy, Permissions-Policy, COOP) and a sandboxed CSP for uploaded files.
- Uploads are verified by magic bytes, size-capped, renamed to random UUIDs; image URLs on reports are allow-listed.
- Login runs a constant-time path for unknown emails; reset/verification tokens are 32 random bytes stored only as SHA-256 hashes; passwords need 8–72 chars with a letter and a digit (bcrypt cost 12).
- CSV export neutralises spreadsheet formula injection; the Gemini key is sent in a header, never a URL.

### Accessibility (WCAG 2.2 AA)

- Skip link, labelled landmarks, `aria-current` navigation, per-route page titles, global `:focus-visible` ring, `prefers-reduced-motion` support and light/dark contrast ≥ 4.5:1.
- Every form control has a programmatic label; errors use `aria-invalid`/`aria-describedby`, an `role="alert"` summary and move focus to the first invalid field.
- Accessible dialogs and mobile drawer (focus trap, Escape, focus return), ARIA tabs in the admin console, live regions for toasts, uploads, search results and chat, and data-table alternatives for every chart.

### Testing & CI

- **351 unit tests** (`npm test`) cover agents, validation, auth tokens, CSRF, rate limiting, storage sniffing, state machines, report visibility, admin policy/CSV/analytics and UI helpers; `npm run test:coverage` reports coverage for `src/lib`.
- GitHub Actions (`.github/workflows/ci.yml`) runs typecheck, ESLint, Prettier, tests and a production build on every push and PR; Dependabot keeps dependencies current.

### Efficiency

- Explicit Prisma `select`s (private columns never loaded for public views), capped list sizes, filters pushed into SQL, parallel independent queries, cached campus metadata (`"use cache"`), and an LRU-bounded in-memory rate limiter.

---

## Quick Start

1. Install dependencies (Node.js 22+):
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` (optional locally; defaults work out of the box), push the schema, and seed demo data:
   ```bash
   npx prisma db push
   npm run db:seed
   ```
3. Start the app:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

### Validation & Tests

```bash
npm test        # Unit & security tests for all agents, matching weights, rate limiter, and session tokens
npm run lint    # ESLint checks
npm run build   # TypeScript + Next.js 16 production build
```

---

## Demo Mode & Preloaded Accounts

Demo Mode is enabled by default (`NEXT_PUBLIC_DEMO_MODE="true"`). Sign in with **1-click Demo Buttons** on `/auth/login` or manually:

| Persona                         | Email                     | Password        | Preloaded Context                                                            |
| ------------------------------- | ------------------------- | --------------- | ---------------------------------------------------------------------------- |
| **Maya Lin** (Student)          | `maya.lin@campus.edu`     | `DemoPass123!`  | Lost MacBook Pro (verified match), Lost Sony XM5 headphones, active messages |
| **Alex Rivera** (Finder)        | `alex.rivera@campus.edu`  | `DemoPass123!`  | Found MacBook Pro, Found Fossil wallet, Found dorm keys                      |
| **Jordan Patel** (Student)      | `jordan.patel@campus.edu` | `DemoPass123!`  | Lost Student ID Card, Found Teal Hydro Flask                                 |
| **Samira Khan** (Student)       | `samira.khan@campus.edu`  | `DemoPass123!`  | Wallet claim in manual review, resolved backpack recovery                    |
| **Officer Elena Vance** (Admin) | `admin@campus.edu`        | `AdminPass123!` | Full Staff & Admin Console access                                            |

---

## API Reference

- `GET /api/meta` — Institutions, campus locations, and aggregate platform stats.
- `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/demo-login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/verify-email` — Signed HTTP-only cookie auth.
- `POST /api/uploads` — Authenticated multipart image upload + Image Intelligence scan (optional Gemini Vision).
- `POST /api/agents/intake` — Live Intake Agent preview for multi-step forms.
- `GET /api/reports` — Filtered, sorted, privacy-safe Lost/Found marketplace feed.
- `POST /api/reports/lost`, `POST /api/reports/found` — Submit reports and trigger the agentic pipeline.
- `GET /api/reports/[id]`, `POST /api/reports/[id]/claim` — Item detail, activity timeline, claim/contact initiation.
- `POST /api/flags` — Report inaccurate or suspicious listings.
- `GET /api/dashboard` — Authenticated user summary, match alerts, recovery timeline, and AI activity.
- `GET /api/matches`, `POST /api/matches`, `PATCH /api/matches/[id]` — Match Center, live weight tuning, and match actions.
- `GET /api/verify/[matchId]`, `POST /api/verify/[matchId]` — Private ownership verification challenge & scoring.
- `GET /api/notifications`, `PATCH /api/notifications` — Notification Center.
- `GET /api/messages`, `POST /api/messages`, `PATCH /api/messages/[conversationId]` — Privacy-safe messaging & block/report controls.
- `GET /api/recovery`, `PATCH /api/recovery/[id]` — 6-stage recovery coordination and dual confirmation.
- `GET /api/admin/overview`, `POST /api/admin/action`, `GET /api/admin/export` — Staff/Admin analytics, moderation, manual review, user management, and CSV export.
