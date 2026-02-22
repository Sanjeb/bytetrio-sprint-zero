const express = require('express');
const Handlebars = require('handlebars');
const { requireAdmin, withValidation } = require('./middleware');
const schemas = require('./schemas');
const eventService = require('../services/eventService');
const adminService = require('../services/adminService');
const templatesModel = require('../models/templatesModel');
const usersModel = require('../models/usersModel');
const preferencesModel = require('../models/preferencesModel');
const preferenceService = require('../services/preferenceService');
const logService = require('../services/logService');
const schedulesModel = require('../models/schedulesModel');
const reminderService = require('../services/reminderService');

const router = express.Router();

router.get('/health', (req, res) => res.json({ status: 'ok', service: 'notification-api' }));
router.get('/ready', (req, res) => res.json({ status: 'ready' }));

router.post('/events/payroll', withValidation(schemas.payrollEventSchema), async (req, res, next) => {
  try {
    const outcome = await eventService.handlePayrollEvent(req.validatedBody);
    if (outcome.duplicate) {
      return res.status(200).json({ status: 'duplicate_ignored', eventId: outcome.eventId });
    }
    return res.status(202).json({ status: 'accepted', ...outcome });
  } catch (error) {
    return next(error);
  }
});

router.post('/admin/broadcasts', requireAdmin, withValidation(schemas.broadcastSchema), async (req, res, next) => {
  try {
    const actorId = req.header('x-actor-id') || 'system';
    const outcome = await adminService.sendBroadcast(req.validatedBody, actorId);
    return res.status(202).json({ status: 'accepted', ...outcome });
  } catch (error) {
    return next(error);
  }
});

router.post('/admin/targeted', requireAdmin, withValidation(schemas.targetedSchema), async (req, res, next) => {
  try {
    const outcome = await adminService.sendTargeted(req.validatedBody);
    return res.status(202).json({ status: 'accepted', ...outcome });
  } catch (error) {
    return next(error);
  }
});

router.post('/admin/schedules', requireAdmin, withValidation(schemas.scheduleSchema), async (req, res, next) => {
  try {
    const actorId = req.header('x-actor-id') || 'system';
    const schedule = await adminService.createSchedule(req.validatedBody, actorId);
    return res.status(201).json(schedule);
  } catch (error) {
    return next(error);
  }
});

router.patch('/admin/schedules/:id', requireAdmin, withValidation(schemas.scheduleUpdateSchema), async (req, res, next) => {
  try {
    const schedule = await adminService.updateSchedule(req.params.id, req.validatedBody);
    if (!schedule) {
      return res.status(404).json({ error: 'Schedule not found or not editable' });
    }
    return res.status(200).json(schedule);
  } catch (error) {
    return next(error);
  }
});

router.delete('/admin/schedules/:id', requireAdmin, async (req, res, next) => {
  try {
    const schedule = await adminService.cancelSchedule(req.params.id);
    if (!schedule) {
      return res.status(404).json({ error: 'Schedule not found or already executed' });
    }
    return res.status(200).json(schedule);
  } catch (error) {
    return next(error);
  }
});

router.get('/admin/schedules', requireAdmin, async (req, res, next) => {
  try {
    const rows = await schedulesModel.listSchedules();
    return res.status(200).json(rows);
  } catch (error) {
    return next(error);
  }
});

router.get('/templates', requireAdmin, async (req, res, next) => {
  try {
    const rows = await templatesModel.listTemplates(req.query.eventType);
    return res.status(200).json(rows);
  } catch (error) {
    return next(error);
  }
});

router.post('/templates', requireAdmin, withValidation(schemas.templateCreateSchema), async (req, res, next) => {
  try {
    const createdBy = req.header('x-actor-id') || 'system';
    const template = await templatesModel.createTemplateVersion({
      ...req.validatedBody,
      created_by: createdBy
    });
    return res.status(201).json(template);
  } catch (error) {
    return next(error);
  }
});

router.post('/templates/:id/publish', requireAdmin, async (req, res, next) => {
  try {
    const template = await templatesModel.publishTemplate(req.params.id);
    if (!template) return res.status(404).json({ error: 'Template not found' });
    return res.status(200).json(template);
  } catch (error) {
    return next(error);
  }
});

router.post('/templates/preview', requireAdmin, withValidation(schemas.templatePreviewSchema), (req, res) => {
  const subject = Handlebars.compile(req.validatedBody.subject_template)(req.validatedBody.context);
  const body = Handlebars.compile(req.validatedBody.body_template)(req.validatedBody.context);
  return res.status(200).json({ subject, body });
});

router.get('/users/:userExternalId/preferences', async (req, res, next) => {
  try {
    const user = await usersModel.findByExternalId(req.params.userExternalId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const pref = await preferenceService.getResolvedPreferences(user.id);
    return res.status(200).json(pref);
  } catch (error) {
    return next(error);
  }
});

router.put('/users/:userExternalId/preferences', withValidation(schemas.preferencesSchema), async (req, res, next) => {
  try {
    const user = await usersModel.findByExternalId(req.params.userExternalId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const current = await preferenceService.getResolvedPreferences(user.id);
    const merged = {
      ...current,
      ...req.validatedBody
    };

    const updated = await preferencesModel.upsertByUserId(user.id, merged);
    return res.status(200).json(updated);
  } catch (error) {
    return next(error);
  }
});

router.post('/users/:userExternalId/payslip-read', withValidation(schemas.payslipReadSchema), async (req, res, next) => {
  try {
    const user = await usersModel.findByExternalId(req.params.userExternalId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    await reminderService.markPayslipRead(user.id, req.validatedBody.payrollCycle);
    return res.status(200).json({ status: 'ok' });
  } catch (error) {
    return next(error);
  }
});

router.get('/logs', requireAdmin, async (req, res, next) => {
  try {
    const logs = await logService.searchLogs(req.query);
    return res.status(200).json(logs);
  } catch (error) {
    return next(error);
  }
});

module.exports = { router };
