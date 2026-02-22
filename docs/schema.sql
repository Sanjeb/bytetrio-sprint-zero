CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('EMPLOYEE', 'PAYROLL_ADMIN', 'FINANCE_OFFICER', 'SYSTEM_ADMIN');
CREATE TYPE notification_type AS ENUM (
  'PAYSLIP_GENERATED',
  'PAYROLL_DELAYED',
  'PAYROLL_FAILED',
  'ADMIN_BROADCAST',
  'TARGETED_ANNOUNCEMENT',
  'PAYSLIP_REMINDER'
);
CREATE TYPE delivery_channel AS ENUM ('EMAIL', 'IN_APP');
CREATE TYPE notification_status AS ENUM ('QUEUED', 'SENT', 'FAILED', 'SKIPPED');
CREATE TYPE schedule_status AS ENUM ('PENDING', 'RUNNING', 'CANCELLED', 'COMPLETED');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  department TEXT,
  role user_role NOT NULL DEFAULT 'EMPLOYEE',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  payslip_generated_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  payroll_delayed_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  payroll_failed_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  admin_broadcast_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  targeted_announcement_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  payslip_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  dnd_start TIMESTAMPTZ,
  dnd_end TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_dnd_range CHECK (
    (dnd_start IS NULL AND dnd_end IS NULL) OR (dnd_start IS NOT NULL AND dnd_end IS NOT NULL AND dnd_end > dnd_start)
  )
);

CREATE TABLE templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key TEXT NOT NULL,
  event_type notification_type NOT NULL,
  version INT NOT NULL,
  subject_template TEXT NOT NULL,
  body_template TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(template_key, version)
);

CREATE UNIQUE INDEX uniq_active_template_per_event ON templates(event_type) WHERE is_active = TRUE;

CREATE TABLE inbound_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT UNIQUE NOT NULL,
  event_type notification_type NOT NULL,
  user_external_id TEXT,
  payload_hash TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  raw_payload JSONB NOT NULL,
  signature_valid BOOLEAN NOT NULL
);

CREATE UNIQUE INDEX uniq_inbound_payload_hash ON inbound_events(payload_hash);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT,
  notification_type notification_type NOT NULL,
  user_id UUID REFERENCES users(id),
  recipient_email TEXT NOT NULL,
  channel delivery_channel NOT NULL,
  template_id UUID REFERENCES templates(id),
  status notification_status NOT NULL DEFAULT 'QUEUED',
  subject TEXT,
  rendered_body TEXT,
  context JSONB NOT NULL,
  payroll_cycle TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uniq_notification_delivery ON notifications(event_id, user_id, notification_type, channel);

CREATE TABLE notification_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  attempt_no INT NOT NULL,
  succeeded BOOLEAN NOT NULL,
  error_summary TEXT,
  metadata JSONB,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(notification_id, attempt_no)
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID REFERENCES notifications(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_email TEXT,
  notification_type notification_type,
  action TEXT NOT NULL,
  details JSONB,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_user_date ON audit_logs(user_id, logged_at DESC);
CREATE INDEX idx_audit_date ON audit_logs(logged_at DESC);

CREATE TABLE scheduled_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  created_by TEXT NOT NULL,
  notification_type notification_type NOT NULL,
  target_filter JSONB NOT NULL,
  template_id UUID REFERENCES templates(id),
  payload JSONB NOT NULL,
  run_at TIMESTAMPTZ NOT NULL,
  status schedule_status NOT NULL DEFAULT 'PENDING',
  queue_job_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notification_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE reminder_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payroll_cycle TEXT NOT NULL,
  reminder_notification_id UUID REFERENCES notifications(id),
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, payroll_cycle)
);

INSERT INTO notification_config(key, value)
VALUES
  ('retry', '{"attempts":3,"intervalSeconds":20}'::jsonb),
  ('retention', '{"auditLogDays":365}'::jsonb),
  ('delivery', '{"timeoutMs":5000}'::jsonb)
ON CONFLICT (key) DO NOTHING;
