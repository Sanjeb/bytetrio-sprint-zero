function requireAdmin(req, res, next) {
  const role = req.header('x-actor-role');
  if (!role || !['PAYROLL_ADMIN', 'SYSTEM_ADMIN'].includes(role)) {
    return res.status(403).json({ error: 'Admin role required' });
  }
  return next();
}

function withValidation(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
    }
    req.validatedBody = parsed.data;
    return next();
  };
}

function errorHandler(err, req, res, next) {
  req.log.error({ err }, 'request failed');
  if (err.message === 'Invalid signature') {
    return res.status(400).json({ error: err.message });
  }
  return res.status(500).json({ error: 'Internal server error' });
}

module.exports = {
  requireAdmin,
  withValidation,
  errorHandler
};
