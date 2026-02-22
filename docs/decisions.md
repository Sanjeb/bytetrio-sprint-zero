# Architectural Decision Records (Condensed)

## ADR-001: Asynchronous Queue for Notification Delivery
- Status: Accepted
- Decision: Use Redis + BullMQ as job orchestration layer.
- Rationale: Meets retry, delayed scheduling, and horizontal worker scaling requirements.
- Consequence: Requires Redis availability and queue monitoring.

## ADR-002: PostgreSQL as System of Record
- Status: Accepted
- Decision: Store templates, preferences, notifications, logs, events, and schedules in PostgreSQL.
- Rationale: Strong consistency, relational querying, and audit-friendly constraints.
- Consequence: Requires index tuning and retention cleanup job.

## ADR-003: Idempotency via Event Registry + Job ID
- Status: Accepted
- Decision: Persist inbound events with unique `event_id` and deterministic payload hash.
- Rationale: Prevent duplicate sends caused by retries/webhook duplicates.
- Consequence: External system must provide stable IDs or deterministic fallback key is used.

## ADR-004: Template Versioning with Publish Flag
- Status: Accepted
- Decision: Keep immutable template versions with one active version per event type.
- Rationale: Enables auditability, rollback, and safe editing.
- Consequence: Admin UI/API must explicitly publish versions.

## ADR-005: Do-Not-Disturb and Immediate Preference Effect
- Status: Accepted
- Decision: Evaluate preferences and DND at send time, not ingest time.
- Rationale: Ensures changes take effect immediately.
- Consequence: Job processing requires user preference lookup on each attempt.

## ADR-006: Reminder Automation as Delayed Job
- Status: Accepted
- Decision: Schedule one delayed reminder job per payroll cycle when payslip notice is sent.
- Rationale: Natural fit for queue delays and idempotent scheduling.
- Consequence: Requires cycle-level unique constraint to prevent multiple reminders.
