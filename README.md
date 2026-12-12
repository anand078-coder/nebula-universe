# NEBULA — 3D Personal Knowledge Universe

NEBULA is an interactive 3D personal knowledge universe built with **React**, **TypeScript**, **Three.js / React Three Fiber**, **Tailwind CSS**, a zero-dependency **Node.js** server API, and optional **Supabase** PostgreSQL + Storage persistence.

---

## Core Capabilities

- **3D Universe & Galaxies**: Multi-shell starfield, volumetric GLSL nebula clouds, central spiral galaxy, 6 thematic galaxies (*Academia*, *Technology*, *Creativity*, *Ventures*, *Thoughts*, *Personal*), custom galaxy creation, smooth camera transitions, and live telemetry.
- **Knowledge Nodes & Neural Connections**: Seven typed celestial geometries scaled by importance (`1–5`), directional/relational 3D pathways across galaxies, attachments (files & reference links), and collision-free node placement.
- **Command Centre & Chronological Timeline**: Collapsible navigation sidebar, `⌘K` / `Ctrl+K` Universal Search, contextual Node Inspector, and Daily/Monthly/Yearly Timeline driven strictly by actual node & activity records.
- **Grounded AI Companion & Knowledge Intelligence**: Server-side AI assistant (`/api/ai/companion`), semantic search, connection suggestions, cluster summaries, knowledge gap detection, and duplicate merge analysis (`/api/ai/intelligence`).
- **Cloud Persistence or Local Sandbox**: Runs seamlessly with `localStorage` out-of-the-box, or connects to Supabase Auth, PostgreSQL (with Row Level Security), and private Storage attachments.

---

## Project Structure

```text
├── api/                         # Vercel serverless functions (/api/health, /api/ai/*)
├── server/                      # Node.js HTTP server & AI/intelligence engine (no devDeps)
│   ├── index.mjs                # Production SPA + API server (npm start)
│   ├── companionEngine.mjs      # Server-side AI companion handler
│   ├── knowledgeIntelligence.mjs# Graph analytics, semantic search & gap/duplicate engine
│   └── vercelAdapter.mjs        # Shared Vercel serverless adapter
├── src/
│   ├── components/
│   │   ├── universe/            # Three.js / R3F 3D scene, galaxies, nodes & pathways
│   │   └── hud/                 # Glassmorphic Command Centre, modals & AI Companion
│   ├── data/                    # Galaxy definitions, node types & relationship metadata
│   ├── lib/supabase.ts          # Supabase client initialization
│   ├── services/                # Repository & RLS-backed Supabase queries
│   ├── shaders/                 # Custom GLSL vertex & fragment shaders
│   ├── types/                   # TypeScript domain contracts
│   └── utils/                   # Positioning algorithms, timeline & local storage fallback
├── supabase/migrations/         # 001_nebula_schema.sql (tables, indexes, RLS & storage)
├── vercel.json                  # Vercel Vite build, security headers & SPA/API rewrites
├── .env.example                 # Safe environment variable template (no secrets)
├── DEPLOYMENT.md                # Full production deployment guide
└── TECHNICAL_REPORT.md          # Phase 10 audit & architecture report
```

---

## Local Development

```bash
npm install
npm run dev
```

Vite serves the frontend and `/api/*` middleware on `http://localhost:5173`.

### Useful Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server with integrated API middleware |
| `npm run check` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run build` | Type-check and compile production bundle to `dist/` |
| `npm run preview` | Preview built `dist/` bundle locally with API routes |
| `npm start` | Start zero-devDependency Node.js production server (`dist/` + `/api/*`) |

---

## Environment Variables

Copy `.env.example` to `.env.local` for local secrets (never commit `.env` or `.env.local` to Git):

- `GEMINI_API_KEY` *(Server-only, optional)* — Enables Gemini API synthesis for `/api/ai/companion`. Never prefix with `VITE_`. When omitted, NEBULA uses deterministic server-side retrieval.
- `VITE_SUPABASE_URL` *(Build-time client var, optional)* — Supabase project URL.
- `VITE_SUPABASE_ANON_KEY` *(Build-time client var, optional)* — Supabase public anon key protected by RLS.
- `PORT` / `HOST` / `SERVE_STATIC` *(Server runtime, optional)* — Defaults to `8787`, `0.0.0.0` (when `dist/` exists), and `true`.

---

## Deploying to GitHub & Vercel

### 1. Push to GitHub

`.gitignore` excludes `node_modules/`, `dist/`, `.env*` secrets, `.vercel/`, and `*.tsbuildinfo`:

```bash
git init
git add .
git commit -m "Prepare NEBULA for production deployment"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 2. Deploy on Vercel

1. Import the GitHub repository in **Vercel** (`New Project`).
2. Vercel detects [`vercel.json`](./vercel.json) automatically:
   - **Framework**: `vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Serverless API**: `api/health.mjs`, `api/ai/companion.mjs`, `api/ai/intelligence.mjs`
3. In **Project Settings → Environment Variables**, optionally add:
   - `GEMINI_API_KEY` (Server-only)
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (if enabling Supabase cloud sync; execute [`supabase/migrations/001_nebula_schema.sql`](./supabase/migrations/001_nebula_schema.sql) in your Supabase SQL Editor first).
4. Deploy and verify `https://<your-domain>/api/health` returns `{"ok":true,...,"runtime":"vercel-serverless"}`.

### 3. Single-Service Node Deployment (Alternative)

To run outside Vercel using only production Node runtime (`npm start` requires **zero `devDependencies`** after `npm run build`):

```bash
npm ci
npm run build
npm prune --omit=dev
npm start
```

See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for detailed configuration.
