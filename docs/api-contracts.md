# API Contracts

Base URL: `/api/v1`
Auth strategy in this scaffold: header-based role simulation (`x-actor-role`, `x-actor-id`) for integration testing.

## 1) Receive Payroll Event
POST `/events/payroll`

Request body:
```json
{
  "eventId": "evt-2026-02-001",
  "type": "PAYSLIP_GENERATED",
  "userId": "123",
  "data": {
    "month": "Feb 2026",
    "url": "https://payroll.local/payslip/123"
  },
  "timestamp": "2026-02-22T08:00:00Z",
  "signature": "hex_hmac"
}
```

Responses:
- `202 Accepted` queued
- `200 OK` duplicate ignored
- `400` validation/signature error

## 2) Admin Broadcast
POST `/admin/broadcasts`

```json
{
  "title": "Payroll window update",
  "message": "Payroll processing delayed by 1 day",
  "payrollCycle": "Feb 2026"
}
```

Responses: `202`

## 3) Targeted Notification
POST `/admin/targeted`

```json
{
  "title": "Finance review",
  "message": "Please approve payout batch",
  "department": "Finance",
  "role": "FINANCE_OFFICER",
  "payrollCycle": "Feb 2026"
}
```

Responses: `202`

## 4) Scheduling
POST `/admin/schedules`

```json
{
  "title": "Payroll notice",
  "notificationType": "ADMIN_BROADCAST",
  "runAt": "2026-02-23T10:00:00Z",
  "targetFilter": {"department":"Engineering"},
  "payload": {"message":"Payroll closed"}
}
```

PATCH `/admin/schedules/:id` (edit before execution)
DELETE `/admin/schedules/:id` (cancel)
GET `/admin/schedules` (list)

## 5) Templates
GET `/templates?eventType=PAYSLIP_GENERATED`
POST `/templates` create new version
POST `/templates/:id/publish` publish version
POST `/templates/preview` render preview

## 6) Preferences
GET `/users/:userExternalId/preferences`
PUT `/users/:userExternalId/preferences`

## 7) Logs
GET `/logs?userExternalId=123&from=2026-02-01&to=2026-02-28`

## 8) Payslip Read Marking (for reminder automation)
POST `/users/:userExternalId/payslip-read`

```json
{ "payrollCycle": "Feb 2026" }
```

## 9) Health
GET `/health`
GET `/ready`
