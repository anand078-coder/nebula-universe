# NEBULA — Production Deployment Guide

## 1. Architecture Overview

NEBULA ships as a modern single-page WebGL application paired with a lightweight, zero-dependency Node.js server (`server/index.mjs`):

- **Frontend (`src/` → `dist/`)**: React 19, TypeScript, Vite, Three.js / React Three Fiber / Drei, Tailwind CSS v4. Code-split into vendor chunks (`three-vendor`, `supabase-vendor`, `icons-vendor`) and lazy-loaded on-demand modals.
- **Server API (`server/index.mjs`)**: Serves `/api/health`, `/api/ai/companion`, and `/api/ai/intelligence`, plus static `dist/` assets in production (`SERVE_STATIC=true`). Keeps `GEMINI_API_KEY` strictly on the server.
- **Database & Auth (`supabase/migrations/001_nebula_schema.sql`)**: Optional Supabase PostgreSQL + Auth + Storage (`nebula-attachments` bucket) protected by Row Level Security (RLS). When `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are unset, NEBULA automatically operates in Local Sandbox mode (`localStorage`).

---

## 2. Environment Variables

Configure variables in `.env.local` (never committed to source control) or your hosting provider's secret store:

| Variable | Scope | Required | Default | Purpose |
| --- | --- | --- | --- | --- |
| `GEMINI_API_KEY` | Server only | Optional | _(unset)_ | Enables Gemini-powered conversational grounding in `/api/ai/companion`. When omitted, server runs deterministic grounded retrieval without hallucination. |
| `PORT` / `NEBULA_API_PORT` | Server | Optional | `8787` | HTTP listen port (`PORT` takes precedence for cloud PaaS compatibility). |
| `HOST` | Server | Optional | `0.0.0.0` (with `dist/`) | Bind host address. |
| `SERVE_STATIC` | Server | Optional | `true` (when `dist/` exists) | Serves compiled `dist/` SPA bundle with immutable asset caching and SPA fallback. |
| `VITE_SUPABASE_URL` | Frontend (Build-time) | Optional | _(unset)_ | Supabase project URL (`https://<ref>.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Frontend (Build-time) | Optional | _(unset)_ | Supabase public anonymous key (safe for browser exposure only alongside strict RLS). |

**Security rule**: Never place `GEMINI_API_KEY` or a Supabase `service_role` key inside any `VITE_*` variable.

---

## 3. Supabase Database & Storage Setup

1. Create a Supabase project.
2. Execute the schema and RLS policies in [`supabase/migrations/001_nebula_schema.sql`](./supabase/migrations/001_nebula_schema.sql) inside the Supabase SQL Editor.
3. Verify the private Storage bucket `nebula-attachments` and its `storage.objects` RLS policies were created (lines 283–318 of the migration).
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` **before** running `npm run build`, because Vite inlines `VITE_*` variables at build time.

---

## 4. Production Build & Startup

### Option A — Single-Service Node Deployment (Recommended)

Ideal for Railway, Render, Fly.io, DigitalOcean App Platform, or a VPS:

```bash
npm ci
npm run build
npm start
```

- `npm run build` runs `tsc -b && vite build`, emitting the production bundle into `dist/`.
- `npm start` executes `node server/index.mjs`, serving both `dist/` and `/api/*` from the same origin on `$PORT` (default `8787`).
- Verify readiness via `GET /api/health` → `{"ok":true,"llmConfigured":...,"staticServing":true}`.

### Option B — Local Preview Verification

To verify the built bundle and API routes locally before pushing:

```bash
npm run build
npm run preview
```

---

## 5. Minimum Client & Browser Requirements

- Modern Chromium, Firefox, Safari, or Edge browser with WebGL enabled (`Hardware Acceleration`).
- Adaptive rendering presets (`Settings → Starfield Density`: **Lite / Balanced / Dense**) automatically scale DPR (`1.25×` / `1.5×` / `2×`) and particle counts so standard laptops run smoothly alongside high-DPI desktops.
