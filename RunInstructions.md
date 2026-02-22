# University Payroll Notification Microservice

Production-style backend microservice for payroll email notifications with event-driven processing, retries, scheduling, preferences, and audit logs.

## Step-by-Step Implementation Order

1. Architecture design: `docs/architecture.md`
2. Decisions and tradeoffs: `docs/decisions.md`
3. Database schema: `docs/schema.sql`
4. API contracts: `docs/api-contracts.md`
5. Service implementation: `src/`
6. Worker processing: `src/workers/`
7. Seed/test templates: `src/templates/`, `scripts/seed.js`

## Local Run

1. Start infra:
```bash
docker compose up -d
```

2. Install deps:
```bash
npm install
```

3. Configure env:
```bash
cp .env.example .env
```

4. Apply schema:
```bash
psql postgres://postgres:postgres@localhost:5432/payroll_notifications -f docs/schema.sql
```

5. Seed users/templates:
```bash
npm run seed
```

6. Run API + workers (separate terminals):
```bash
npm run dev
npm run worker
npm run maintenance
```

7. Mail testing:
- SMTP: `localhost:1025`
- Mail UI: http://localhost:8025

## Core Endpoints

- `POST /api/v1/events/payroll`
- `POST /api/v1/admin/broadcasts`
- `POST /api/v1/admin/targeted`
- `POST /api/v1/admin/schedules`
- `PATCH /api/v1/admin/schedules/:id`
- `DELETE /api/v1/admin/schedules/:id`
- `GET /api/v1/templates`
- `POST /api/v1/templates`
- `POST /api/v1/templates/:id/publish`
- `POST /api/v1/templates/preview`
- `GET /api/v1/users/:userExternalId/preferences`
- `PUT /api/v1/users/:userExternalId/preferences`
- `GET /api/v1/logs`

## Notes

- API role simulation for admin endpoints uses headers: `x-actor-role`, `x-actor-id`.
- Event integrity is validated using HMAC `signature`.
- Duplicate events are ignored through DB uniqueness constraints.
