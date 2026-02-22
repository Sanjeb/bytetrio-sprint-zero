# University Payroll Notification Microservice Architecture

## 1. Overview

This service provides payroll-related email notifications for a university payroll ecosystem. It consumes payroll events, applies user preferences, renders templates, dispatches email via SMTP, and records full audit logs.

Primary architectural pattern: **event-driven microservice** with asynchronous job processing.

Flow:

1. External Payroll System sends signed event to Event Trigger API.
2. API validates, deduplicates, and enqueues a notification job.
3. Worker processes jobs, renders templates, sends email, retries on transient failure.
4. Audit trail is stored in PostgreSQL.
5. Background maintenance handles reminders, retention cleanup, and scheduled notifications.

## 2. Logical Components

### 2.1 Event Trigger API (Express)

Responsibilities:
- Verify HMAC signature and payload schema
- Detect duplicates (idempotency)
- Persist incoming event metadata
- Push normalized jobs to BullMQ queue

### 2.2 Queue Layer (Redis + BullMQ)

Responsibilities:
- Decouple ingestion from delivery
- Control retry behavior (3 attempts)
- Support delayed jobs for scheduled notifications and reminders
- Provide backpressure handling

### 2.3 Worker Processor

Responsibilities:
- Resolve recipients
- Enforce preferences and DND windows
- Render template version with Handlebars
- Send email through SMTP
- Persist notification status and delivery logs

### 2.4 Email Service (Nodemailer)

Responsibilities:
- SMTP transport (MailHog locally)
- Delivery timeout and fail-fast behavior
- Structured metadata for observability

### 2.5 Audit and Config Storage (PostgreSQL)

Responsibilities:
- Store users, preferences, templates, notifications, delivery attempts, event dedupe records
- Support log queries by user/date
- Enforce data retention policy

## 3. Key Design Principles

- **Idempotency**: unique event IDs and deterministic dedupe key prevent duplicate processing.
- **Retryable jobs**: BullMQ handles retry with configurable backoff.
- **Template-driven messaging**: versioned templates with preview and controlled publication.
- **Loose coupling**: payroll system only depends on contract + signature.
- **Horizontal scale**: stateless API + independently scaled workers.
- **Fail-safe execution**: final failure is logged and escalated.
- **Configuration-driven behavior**: retry intervals, retention period, and SMTP from env/config table.

## 4. NFR Mapping

- Delivery < 5s: asynchronous queue + simple render path + indexed DB lookups
- 10,000 concurrent users: API remains lightweight, workers scale out by queue concurrency
- 99.9% availability: separate API/worker processes, retry mechanisms, graceful degradation
- Encryption in transit: HTTPS for API and TLS-enabled SMTP supported
- Duplicate event safety: unique constraints + queue jobId strategy

## 5. Operational Observability

- Structured JSON logs (request ID, event ID, notification ID)
- Health endpoints for API and worker readiness
- Persistent delivery attempt logs for audit and debugging
- Metrics-ready integration points around queue and SMTP latency

## 6. Security

- HMAC validation for inbound payroll events
- Payload schema validation
- Environment-based secret management
- Role checks for admin endpoints

## 7. Extensibility

Channel abstraction (`channel` field + transport adapters) allows future SMS/push without core redesign.
