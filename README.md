# Shutter Studio Gallery

Premium Event Gallery SaaS Platform — production-ready monorepo with React, Express, Supabase, Tauri, and Capacitor.

## Architecture

```
shutter-studio-gallery/
├── apps/
│   ├── web/          # React + Vite frontend
│   ├── api/          # Express.js TypeScript API
│   ├── desktop/      # Tauri desktop wrapper
│   └── mobile/       # Capacitor mobile wrapper
├── packages/
│   └── shared/       # Shared TypeScript types & utilities
└── supabase/
    └── migrations/   # Database schema
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Animation | Framer Motion, GSAP, Three.js, React Three Fiber |
| Backend | Node.js, Express.js, TypeScript |
| Database | Supabase (PostgreSQL) |
| Storage | Supabase Storage |
| Desktop | Tauri 2 |
| Mobile | Capacitor 7 |

## Quick Start

### Prerequisites

- Node.js 20+
- Supabase project (optional for local dev with mock fallback)

### Setup

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your Supabase credentials

# Run database migration in Supabase SQL Editor
# File: supabase/migrations/001_initial_schema.sql

# Start development servers
npm run dev
```

- **Web**: http://localhost:5173
- **API**: http://localhost:3001

### Login Credentials

| Field | Value |
|-------|-------|
| Email | `abdelghany@admin.com` |
| Password | `shutterstudio` |

## Features

- **Cinematic 3D Intro** — Three.js neon animation with particles, light rays, camera flash
- **Event Wizard** — 7-step creation flow (client, event, cover, photos, videos, review, publish)
- **Public Gallery** — Luxury visitor experience with virtual scrolling, lazy loading, fullscreen viewer
- **QR Codes** — Auto-generated on publish (PNG + SVG)
- **Analytics** — Global and per-event tracking (scans, views, downloads, visitors)
- **Settings** — Full platform configuration
- **Performance** — Route splitting, code splitting, virtual scroll, memoization, Suspense

## Public Gallery URL Format

```
shutterstudio.com/{client-slug}/{event-slug}
```

Example: `http://localhost:5173/bmw/summer-launch-a1b2c3d4`

## Supabase Setup

1. Create a Supabase project at https://supabase.com
2. Run `supabase/migrations/001_initial_schema.sql` in the SQL Editor
3. Create a Storage bucket named `media` (public)
4. Add credentials to `.env`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

## Desktop (Tauri)

```bash
cd apps/desktop
npm install
npm run dev
```

## Mobile (Capacitor)

```bash
# Build web first
npm run build:web

cd apps/mobile
npm install
npm run sync
npm run android  # or npm run ios
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start API + Web concurrently |
| `npm run dev:web` | Start frontend only |
| `npm run dev:api` | Start API only |
| `npm run build` | Build all workspaces |
| `npm run typecheck` | TypeScript check all packages |

## Performance Targets

- Lighthouse Score 95+
- Virtual scrolling for thousands of media items
- Lazy loading images and videos
- GPU-accelerated animations
- Route and code splitting

## License

Proprietary — Shutter Studio Gallery
