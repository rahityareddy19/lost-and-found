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

## Quick Start

1. Install dependencies:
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

| Persona | Email | Password | Preloaded Context |
| --- | --- | --- | --- |
| **Maya Lin** (Student) | `maya.lin@campus.edu` | `DemoPass123!` | Lost MacBook Pro (verified match), Lost Sony XM5 headphones, active messages |
| **Alex Rivera** (Finder) | `alex.rivera@campus.edu` | `DemoPass123!` | Found MacBook Pro, Found Fossil wallet, Found dorm keys |
| **Jordan Patel** (Student) | `jordan.patel@campus.edu` | `DemoPass123!` | Lost Student ID Card, Found Teal Hydro Flask |
| **Samira Khan** (Student) | `samira.khan@campus.edu` | `DemoPass123!` | Wallet claim in manual review, resolved backpack recovery |
| **Officer Elena Vance** (Admin) | `admin@campus.edu` | `AdminPass123!` | Full Staff & Admin Console access |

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
