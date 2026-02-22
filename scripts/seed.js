const fs = require('fs');
const path = require('path');
const { pool, query } = require('../src/config/db');
const { env, assertRequired } = require('../src/config/env');

const seedUsers = [
  {
    externalId: '123',
    email: 'faculty.one@university.local',
    fullName: 'Faculty One',
    department: 'Engineering',
    role: 'EMPLOYEE'
  },
  {
    externalId: '124',
    email: 'staff.one@university.local',
    fullName: 'Staff One',
    department: 'Finance',
    role: 'FINANCE_OFFICER'
  },
  {
    externalId: '900',
    email: 'payroll.admin@university.local',
    fullName: 'Payroll Admin',
    department: 'Payroll',
    role: 'PAYROLL_ADMIN'
  },
  {
    externalId: '901',
    email: 'system.admin@university.local',
    fullName: 'System Admin',
    department: 'IT',
    role: 'SYSTEM_ADMIN'
  }
];

const templates = [
  {
    template_key: 'payslip_generated_default',
    event_type: 'PAYSLIP_GENERATED',
    subject_template: 'Payslip generated for {{month}}',
    bodyFile: 'payslip-generated.hbs'
  },
  {
    template_key: 'payroll_delayed_default',
    event_type: 'PAYROLL_DELAYED',
    subject_template: 'Payroll delayed for {{month}}',
    bodyFile: 'payroll-delayed.hbs'
  },
  {
    template_key: 'payroll_failed_default',
    event_type: 'PAYROLL_FAILED',
    subject_template: 'URGENT: Payroll processing failed for {{month}}',
    bodyFile: 'payroll-failed.hbs'
  },
  {
    template_key: 'admin_broadcast_default',
    event_type: 'ADMIN_BROADCAST',
    subject_template: '{{title}}',
    bodyFile: 'admin-broadcast.hbs'
  },
  {
    template_key: 'targeted_announcement_default',
    event_type: 'TARGETED_ANNOUNCEMENT',
    subject_template: '{{title}}',
    bodyFile: 'targeted-announcement.hbs'
  },
  {
    template_key: 'payslip_reminder_default',
    event_type: 'PAYSLIP_REMINDER',
    subject_template: 'Reminder: Payslip pending review for {{payrollCycle}}',
    bodyFile: 'payslip-reminder.hbs'
  }
];

async function seed() {
  assertRequired();
  console.log(`Seeding using ${env.databaseUrl}`);

  for (const user of seedUsers) {
    await query(
      `
        INSERT INTO users(external_id, email, full_name, department, role)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (external_id) DO UPDATE SET
          email = EXCLUDED.email,
          full_name = EXCLUDED.full_name,
          department = EXCLUDED.department,
          role = EXCLUDED.role,
          updated_at = NOW()
      `,
      [user.externalId, user.email, user.fullName, user.department, user.role]
    );
  }

  for (const tpl of templates) {
    const bodyTemplate = fs.readFileSync(path.join(__dirname, '..', 'src', 'templates', tpl.bodyFile), 'utf8');

    await query(
      `
        INSERT INTO templates(template_key, event_type, version, subject_template, body_template, is_active, created_by)
        VALUES ($1, $2, 1, $3, $4, TRUE, 'seed')
        ON CONFLICT (template_key, version) DO UPDATE SET
          subject_template = EXCLUDED.subject_template,
          body_template = EXCLUDED.body_template,
          is_active = TRUE
      `,
      [tpl.template_key, tpl.event_type, tpl.subject_template, bodyTemplate]
    );

    await query('UPDATE templates SET is_active = FALSE WHERE event_type = $1 AND template_key <> $2', [
      tpl.event_type,
      tpl.template_key
    ]);
  }

  console.log('Seed complete');
}

seed()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
