const { query } = require('../config/db');

async function markPayslipRead(userId, payrollCycle) {
  const { rowCount } = await query(
    `
      UPDATE reminder_registry
      SET reminder_sent = TRUE
      WHERE user_id = $1 AND payroll_cycle = $2
    `,
    [userId, payrollCycle]
  );

  return rowCount > 0;
}

module.exports = {
  markPayslipRead
};
