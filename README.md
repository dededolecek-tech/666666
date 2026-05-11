# Energy Orbit

Energy Orbit is an energy monitoring SaaS demo and pilot platform for dashboards, CSV/Excel/API ingestion, device connectors, anomaly alerts, reports, forecasting, role permissions, audit logs, production database preparation, system health checks, and backup export.

## Current Version

Version: `3.0 demo / MVP pilot`

The local runtime uses JSON fallback storage by default, while production database schema and seed exports are prepared for PostgreSQL / Prisma.

## Quick Start

Install dependencies:

```bash
npm install
```

Start backend:

```bash
npm run dev:api
```

Start frontend:

```bash
npm run dev:web -- --host 127.0.0.1 --port 5175
```

Open:

```text
http://127.0.0.1:5175/signin
```

## Verification

Run the full handoff check:

```bash
npm run verify
```

This runs:

- `npm run lint`
- `npm run build`
- `npm run db:snapshot`
- `npm run smoke`

## Key Backend APIs

- `GET /api/backend-info`
- `GET /api/system/health`
- `GET /api/system/operations`
- `GET /api/system/backup`
- `GET /api/database/schema`
- `GET /api/database/schema.sql`
- `GET /api/database/readiness`
- `POST /api/energy-data/import`
- `POST /api/meter-readings`
- `GET /api/ingestion-queue`
- `GET /api/sync-logs`
- `GET /api/realtime/quality`
- `GET /api/analytics/forecast`

## Production Database Package

Generate SQL and snapshot files:

```bash
npm run db:snapshot
```

Outputs:

- `server/data/production-schema.sql`
- `server/data/production-seed.sql`
- `server/data/production-snapshot.json`

## Environment

Copy `.env.example` and adjust as needed:

```bash
PORT=3001
VITE_API_BASE_URL=http://127.0.0.1:3001
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/energy_orbit
ENFORCE_RBAC=false
ENFORCE_API_KEY=false
```

For a controlled production pilot, set:

```bash
ENFORCE_RBAC=true
ENFORCE_API_KEY=true
```

## Documentation

- Deployment guide: `DEPLOYMENT.md`
- Release checklist: `RELEASE-CHECKLIST.md`
- Prisma schema: `prisma/schema.prisma`

## Important Notes

Forecasting and savings outputs are suitable for demo and pilot decision support. Commercial guarantees should be validated against longer customer historical datasets, calibrated meters, and agreed measurement methodology.
