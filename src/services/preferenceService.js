const preferencesModel = require('../models/preferencesModel');
const { isInRange } = require('../utils/time');

const eventPrefMap = {
  PAYSLIP_GENERATED: 'payslip_generated_enabled',
  PAYROLL_DELAYED: 'payroll_delayed_enabled',
  PAYROLL_FAILED: 'payroll_failed_enabled',
  ADMIN_BROADCAST: 'admin_broadcast_enabled',
  TARGETED_ANNOUNCEMENT: 'targeted_announcement_enabled',
  PAYSLIP_REMINDER: 'payslip_reminder_enabled'
};

function defaultPreferences() {
  return {
    email_enabled: true,
    in_app_enabled: true,
    payslip_generated_enabled: true,
    payroll_delayed_enabled: true,
    payroll_failed_enabled: true,
    admin_broadcast_enabled: true,
    targeted_announcement_enabled: true,
    payslip_reminder_enabled: true,
    dnd_start: null,
    dnd_end: null
  };
}

async function getResolvedPreferences(userId) {
  const record = await preferencesModel.getByUserId(userId);
  return record || defaultPreferences();
}

async function isEmailAllowed(userId, notificationType, at = new Date()) {
  const pref = await getResolvedPreferences(userId);
  const eventPrefKey = eventPrefMap[notificationType];

  if (!pref.email_enabled) return { allowed: false, reason: 'EMAIL_DISABLED' };
  if (eventPrefKey && pref[eventPrefKey] === false) return { allowed: false, reason: 'TYPE_DISABLED' };
  if (isInRange(at, pref.dnd_start, pref.dnd_end)) return { allowed: false, reason: 'DND_ACTIVE' };

  return { allowed: true, reason: 'OK' };
}

module.exports = {
  defaultPreferences,
  getResolvedPreferences,
  isEmailAllowed
};
