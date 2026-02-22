const Handlebars = require('handlebars');
const templatesModel = require('../models/templatesModel');

async function getActiveTemplateOrThrow(eventType) {
  const template = await templatesModel.getActiveByEventType(eventType);
  if (!template) {
    throw new Error(`No active template for event type ${eventType}`);
  }
  return template;
}

function render(template, context) {
  const subjectCompiler = Handlebars.compile(template.subject_template);
  const bodyCompiler = Handlebars.compile(template.body_template);

  return {
    subject: subjectCompiler(context),
    body: bodyCompiler(context)
  };
}

module.exports = {
  getActiveTemplateOrThrow,
  render
};
