# Architecture — Payroll Notification System (Sprint 0)

## 1. Overview
This project is a Payroll Notification System that informs employees when payroll events occur (e.g., salary credited, payslip generated, payroll delayed). The system is designed using an event-driven approach so notifications can be delivered reliably across multiple channels (Email, SMS, In-App) with logging and retry support.

## 2. Goals
- Send payroll-related notifications quickly and reliably.
- Support multiple notification channels (Email/SMS/In-App).
- Maintain an audit trail for compliance (who was notified, when, and status).
- Allow administrators to configure templates, channels, and rules.
- Design for future scalability (more users, more events, more channels).

## 3. Non-Goals (Sprint 0)
- Full UI implementation (only planned).
- Full production-grade SMS provider integration (only planned).
- Complex payroll calculations (assumed to be done by an external payroll system).

## 4. High-Level Architecture (Components)

### 4.1 Modules
1. **Payroll System (External / Upstream)**
   - Existing payroll software (HRMS/ERP).
   - Emits events when payroll actions occur (credited, slip generated, failed).

2. **API Gateway / Web Server**
   - Receives payroll events (webhook / REST endpoint).
   - Performs authentication, validation, rate limiting (future).

3. **Event Processor**
   - Converts incoming payroll data into internal events.
   - Publishes events to the queue/event bus.

4. **Message Queue / Event Bus**
   - Decouples payroll events from notification delivery.
   - Enables retries, scaling, and asynchronous processing.
   - Examples: RabbitMQ/Kafka/SQS (implementation choice may vary).

5. **Notification Service**
   - Reads events from the queue.
   - Applies business rules (who should be notified, which channel).
   - Calls channel providers.

6. **Channel Providers**
   - **Email Provider** (SMTP/SendGrid/etc.)
   - **SMS Provider** (Twilio/etc.)
   - **In-App Notifications** (DB + UI planned)

7. **Template Service**
   - Stores and renders message templates (subject/body).
   - Supports placeholders like employee_name, month, amount.

8. **Database**
   - Users, preferences, events, notification logs, templates, retry status.
   - Enables audit trail and reporting.

9. **Logging & Monitoring**
   - Stores system logs and delivery outcomes.
   - Used for debugging + compliance.

---

## 5. Architecture Diagram (Text)
[Payroll System]
      |
      |  (Payroll Event / Webhook)
      v
[API Gateway / Receiver]
      |
      v
[Event Processor] ---> [Database: Events + Audit]
      |
      v
[Queue / Event Bus]
      |
      v
[Notification Service]
   |        |        |
   v        v        v
[Email]   [SMS]   [In-App]
   |
   v
[Database: Notification Logs]

## 6. Data Flow (End-to-End)
1. Payroll System generates an event (e.g., `PAYROLL_CREDITED`).
2. API Receiver validates the request and extracts event data.
3. Event Processor normalizes the payload and stores the event record.
4. Event is pushed to the Queue/Event Bus.
5. Notification Service consumes the event and resolves:
   - recipients
   - channels
   - templates
6. Notification Service sends messages using channel providers.
7. Delivery results are stored in Notification Logs (success/failure/retries).

## 7. Key Business Rules (Examples)
- If payroll is credited → notify employee via Email (default) + SMS (if enabled).
- If payslip generated → notify employee, include link/attachment reference (future).
- If payroll delayed → notify HR Admin + all impacted employees.
- Each employee can opt-in/out of channels.

## 8. Database Model (Sprint 0 Draft)

### 8.1 Tables / Collections
- **users**
  - user_id, name, email, phone, department, status
- **notification_preferences**
  - user_id, email_enabled, sms_enabled, inapp_enabled
- **events**
  - event_id, event_type, source, timestamp, payload_json
- **templates**
  - template_id, event_type, channel, subject, body, version, is_active
- **notification_logs**
  - log_id, event_id, user_id, channel, status, attempts, last_attempt_at, error_message

## 9. Reliability & Retry Strategy
- If a notification fails:
  - retry up to N times (e.g., 3)
  - exponential backoff (e.g., 1 min, 5 min, 15 min)
- After max retries:
  - mark status as FAILED
  - alert admin (future enhancement)

## 10. Security Considerations
- Webhook/API authentication (API key / JWT planned).
- Sensitive config stored in `.env` (never commit secrets).
- Audit logs are immutable (future enhancement).
- Role-based access control planned for admin actions.

## 11. Performance & Scalability
- Queue-based design allows horizontal scaling of Notification Service.
- Multiple consumers can process events in parallel.
- Templates cached for faster rendering (future).
- Database indexing for event_id, user_id, status.

## 12. Observability (Logs & Metrics)
### Logs
- Event received
- Event published to queue
- Notification attempt + status
- Provider response / errors

### Metrics (Future)
- Delivery success rate (%)
- Average notification latency (seconds)
- Retry count
- Queue depth

## 13. Deployment (Planned)
- Docker + docker-compose used for local setup.
- Services:
  - api
  - worker (notification service)
  - database
  - queue (if included)

## 14. Future Enhancements (Roadmap)
- Admin dashboard (manage templates, view logs, resend notifications).
- SMS provider integration.
- In-app notification UI.
- Multi-language templates.
- SLA alerts and escalation workflow.
- Integration with enterprise tools (Slack/Teams).

---
**Document Owner:** Team  
**Last Updated:** 2026-02-22