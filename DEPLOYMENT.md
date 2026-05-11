# Energy Orbit Deployment Guide

Energy Orbit currently supports two deployment modes:

- Local demo mode with JSON fallback storage.
- Production pilot mode prepared for PostgreSQL / Prisma.

## Local Demo

Install dependencies:

```bash
npm install
```

Start the API:

```bash
npm run dev:api
```

Start the web app:

```bash
npm run dev:web -- --host 127.0.0.1 --port 5175
```

Open:

```text
http://127.0.0.1:5175/signin
```

## Pre-Release Verification

Run:

```bash
npm run verify
```

This runs lint, production build, database snapshot export, and smoke tests.

If the smoke test fails, confirm both local services are running:

```bash
npm run dev:api
npm run dev:web -- --host 127.0.0.1 --port 5175
```

## Database Preparation

Generate the production database package:

```bash
npm run db:snapshot
```

Generated files:

- `server/data/production-schema.sql`
- `server/data/production-seed.sql`
- `server/data/production-snapshot.json`

The production schema is also available at:

```text
GET /api/database/schema
GET /api/database/schema.sql
GET /api/database/readiness
```

## Production Environment

Recommended environment variables:

```bash
PORT=3001
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/energy_orbit
ENFORCE_RBAC=true
ENFORCE_API_KEY=true
```

For local demo:

```bash
VITE_API_BASE_URL=http://127.0.0.1:3001
ENFORCE_RBAC=false
ENFORCE_API_KEY=false
```

## Operational Endpoints

- `GET /api/system/health`
- `GET /api/system/operations`
- `GET /api/system/backup`
- `GET /api/ingestion-queue`
- `GET /api/sync-logs`
- `GET /api/realtime/quality`
- `GET /api/integration/diagnostics`

## Backup

Before major imports or handoff:

```text
GET /api/system/backup
```

Store the JSON backup together with the SQL schema and seed package. For PostgreSQL production, schedule daily database dumps.

## Vercel Notes

The frontend is Vite and can build with:

```bash
npm run build
```

For a full production backend, prefer a persistent Node service or server environment where the Express API can run continuously with PostgreSQL. Vercel static hosting is suitable for the frontend, but real-time ingestion and long-running device integrations are better served by a persistent backend runtime.
