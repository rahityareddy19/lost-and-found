# Lost & Found Detective

**Find what matters. Return what belongs.**

An AI-powered, privacy-first campus Lost & Found platform built with **Next.js 16 (App Router + TypeScript)**, **Tailwind CSS v4**, **Prisma ORM (SQLite default / PostgreSQL-ready)**, **Zod**, **Recharts**, and **Lucide Icons**.

---

## Quick Start (One Command)

1. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
2. Push the database schema and load realistic demo data:
   ```bash
   npx prisma db push
   npm run db:seed
   ```
   *(The app also auto-seeds on first API request if the database is empty.)*
3. Start the application:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

For production:
```bash
npm run build
npm start
```

---

## Demo Mode & Preloaded Accounts

Demo Mode is enabled by default (`NEXT_PUBLIC_DEMO_MODE="true"`). You can sign in with **1-click Demo Buttons** on `/auth/login` or manually with:

| Persona | Email | Password | Preloaded Context |
| --- | --- | --- | --- |
| **Maya Lin** (Student) | `maya.lin@campus.edu` | `DemoPass123!` | Lost MacBook Pro (verified match), Lost Sony XM5 headphones, active messages |
| **Alex Rivera** (Finder) | `alex.rivera@campus.edu` | `DemoPass123!` | Found MacBook Pro, Found Fossil wallet, Found dorm keys |
| **Jordan Patel** (Student) | `jordan.patel@campus.edu` | `DemoPass123!` | Lost Student ID Card, Found Teal Hydro Flask |
| **Samira Khan** (Student) | `samira.khan@campus.edu` | `DemoPass123!` | Wallet claim in manual review, resolved backpack recovery |
| **Officer Elena Vance** (Admin) | `admin@campus.edu` | `AdminPass123!` | Full Staff & Admin Console access |

---

## Agentic Workflow & Simulated vs. External AI

The platform models seven cooperating logical agents in `src/lib/agents/intelligence.ts` and `src/lib/agents/workflow.ts`:

1. **Intake Agent**: Classifies item categories, extracts keywords & structured `ItemAttribute` rows, detects missing fields, and calculates metadata completeness.
2. **Image Intelligence Agent**: Scans uploaded images (`POST /api/uploads`), extracts tags, color, category, brand hints, and generates a 16-dimensional visual signature vector for similarity comparison.
3. **Matching Agent**: Computes an explainable weighted confidence score (`0–100%`) across 7 configurable weights:
   - Image similarity (`30%`)
   - Category match (`15%`)
   - Color / brand / model (`15%`)
   - Description similarity (`15%`)
   - Time proximity (`10%`)
   - Location proximity (`10%`)
   - Distinctive attributes (`5%`)
4. **Verification Agent**: Generates private ownership questions from sealed finder details (never exposed to claimants), scores answers, enforces attempt rate limiting, and escalates uncertain cases (`40–69%`) to campus staff.
5. **Notification Agent**: Creates deduplicated in-app notifications and logs simulated email/push delivery events.
6. **Recovery Coordinator Agent**: Guides owner and finder through a 6-stage timeline (`MATCH_IDENTIFIED` -> `VERIFICATION_PENDING` -> `OWNERSHIP_VERIFIED` -> `HANDOVER_ARRANGED` -> `ITEM_RETURNED` -> `CASE_CLOSED`) with staffed Campus Safe Hub recommendations and dual-party confirmation.
7. **Trust & Safety Agent**: Detects PII leakage (raw emails/phones), abusive or payment-scam phrasing, rate-limits claims/messages, and queues flags for staff review.

### Connecting Real External AI & Services
All AI-assisted results are clearly labeled **"AI-assisted"** and never auto-declare ownership. To plug in real cloud AI or notification providers:
- **Vision / Embeddings**: Swap `runImageIntelligenceAgent` in `src/lib/agents/intelligence.ts` with OpenAI Vision (`OPENAI_API_KEY`) or Gemini Multimodal (`GEMINI_API_KEY`).
- **Cloud Storage**: Swap `saveUploadedImage` in `src/lib/storage.ts` to upload to S3, GCS, or Cloudinary.
- **Email / Push**: Extend `dispatchNotification` in `src/lib/agents/workflow.ts` with Nodemailer (`SMTP_HOST`) or Web Push.
- **PostgreSQL**: Change `provider = "postgresql"` in `prisma/schema.prisma` and set `DATABASE_URL` in `.env` (recommended for persistent multi-instance cloud hosting).
- **Vercel Zero-Config Demo**: If `DATABASE_URL` is omitted on Vercel, `src/lib/prisma.ts` automatically copies `prisma/template.db` into `/tmp/lfd-demo.db` for ephemeral demo usage, and `src/lib/storage.ts` falls back to inline data URIs on read-only serverless filesystems.

---

## API Reference

- `GET /api/meta` — Institutions, campus locations, and aggregate platform stats.
- `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/demo-login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/verify-email` — Cookie-signed session auth.
- `POST /api/uploads` — Authenticated multipart image upload + Image Intelligence scan.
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
