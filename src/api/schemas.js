const { z } = require('zod');

const notificationTypeEnum = z.enum([
  'PAYSLIP_GENERATED',
  'PAYROLL_DELAYED',
  'PAYROLL_FAILED',
  'ADMIN_BROADCAST',
  'TARGETED_ANNOUNCEMENT',
  'PAYSLIP_REMINDER'
]);

const roleEnum = z.enum(['EMPLOYEE', 'PAYROLL_ADMIN', 'FINANCE_OFFICER', 'SYSTEM_ADMIN']);

const payrollEventSchema = z.object({
  eventId: z.string().min(1).optional(),
  type: notificationTypeEnum,
  userId: z.string().min(1).optional(),
  data: z.record(z.any()).default({}),
  timestamp: z.string().datetime(),
  signature: z.string().min(10)
});

const broadcastSchema = z.object({
  title: z.string().min(1),
  message: z.string().min(1),
  payrollCycle: z.string().optional()
});

const targetedSchema = z.object({
  title: z.string().min(1),
  message: z.string().min(1),
  department: z.string().optional(),
  role: roleEnum.optional(),
  payrollCycle: z.string().optional()
});

const scheduleSchema = z.object({
  title: z.string().min(1),
  notificationType: notificationTypeEnum,
  templateId: z.string().uuid().optional(),
  runAt: z.string().datetime(),
  targetFilter: z.record(z.any()).default({}),
  payload: z.record(z.any())
});

const scheduleUpdateSchema = scheduleSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, { message: 'At least one field is required' });

const templateCreateSchema = z.object({
  template_key: z.string().min(1),
  event_type: notificationTypeEnum,
  subject_template: z.string().min(1),
  body_template: z.string().min(1)
});

const templatePreviewSchema = z.object({
  subject_template: z.string().min(1),
  body_template: z.string().min(1),
  context: z.record(z.any()).default({})
});

const preferencesSchema = z
  .object({
    email_enabled: z.boolean().optional(),
    in_app_enabled: z.boolean().optional(),
    payslip_generated_enabled: z.boolean().optional(),
    payroll_delayed_enabled: z.boolean().optional(),
    payroll_failed_enabled: z.boolean().optional(),
    admin_broadcast_enabled: z.boolean().optional(),
    targeted_announcement_enabled: z.boolean().optional(),
    payslip_reminder_enabled: z.boolean().optional(),
    dnd_start: z.string().datetime().nullable().optional(),
    dnd_end: z.string().datetime().nullable().optional()
  })
  .refine(
    (obj) => {
      if (obj.dnd_start === undefined && obj.dnd_end === undefined) return true;
      if ((obj.dnd_start && !obj.dnd_end) || (!obj.dnd_start && obj.dnd_end)) return false;
      return new Date(obj.dnd_end).getTime() > new Date(obj.dnd_start).getTime();
    },
    { message: 'Invalid DND range' }
  );

const payslipReadSchema = z.object({
  payrollCycle: z.string().min(1)
});

module.exports = {
  payrollEventSchema,
  broadcastSchema,
  targetedSchema,
  scheduleSchema,
  scheduleUpdateSchema,
  templateCreateSchema,
  templatePreviewSchema,
  preferencesSchema,
  payslipReadSchema
};
