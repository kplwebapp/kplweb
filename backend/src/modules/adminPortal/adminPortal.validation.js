const Joi = require('joi');
const { DECISION_ACTIONS, WORKFLOW_STATUSES } = require('./constants');

const categorySchema = Joi.object({
  name: Joi.string().trim().max(80).required(),
  minAge: Joi.number().integer().min(0).max(120).allow(null),
  maxAge: Joi.number().integer().min(0).max(120).allow(null),
  genders: Joi.array().items(Joi.string().trim().max(30)).max(6).default([]),
});

const organizationSchema = Joi.object({
  name: Joi.string().trim().min(2).max(200).required(),
  logoUrl: Joi.string().trim().max(2000).allow('', null),
  contactPerson: Joi.string().trim().max(200).allow('', null),
  contactEmail: Joi.string().trim().email().max(200).allow('', null),
  contactPhone: Joi.string().trim().max(30).allow('', null),
  address: Joi.string().trim().max(500).allow('', null),
  country: Joi.string().trim().max(100).allow('', null),
  state: Joi.string().trim().max(100).allow('', null),
  city: Joi.string().trim().max(100).allow('', null),
  status: Joi.string().valid('ACTIVE', 'SUSPENDED', 'ARCHIVED').default('ACTIVE'),
  administratorUserIds: Joi.array().items(Joi.number().integer().positive()).max(20).default([]),
});

const organizationUpdateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(200),
  logoUrl: Joi.string().trim().max(2000).allow('', null),
  contactPerson: Joi.string().trim().max(200).allow('', null),
  contactEmail: Joi.string().trim().email().max(200).allow('', null),
  contactPhone: Joi.string().trim().max(30).allow('', null),
  address: Joi.string().trim().max(500).allow('', null),
  country: Joi.string().trim().max(100).allow('', null),
  state: Joi.string().trim().max(100).allow('', null),
  city: Joi.string().trim().max(100).allow('', null),
  status: Joi.string().valid('ACTIVE', 'SUSPENDED', 'ARCHIVED'),
  administratorUserIds: Joi.array().items(Joi.number().integer().positive()).max(20),
}).min(1);

const seasonSchema = Joi.object({
  organizationId: Joi.number().integer().positive().required(),
  name: Joi.string().trim().min(2).max(150).required(),
  year: Joi.number().integer().min(2000).max(2100).required(),
  registrationStart: Joi.date().iso().allow(null),
  registrationEnd: Joi.date().iso().allow(null),
  ageCutoffDate: Joi.date().iso().allow(null),
  categories: Joi.array().items(categorySchema).max(20).default([]),
  eligibility: Joi.object().unknown(true).default({}),
  teamConfig: Joi.object().unknown(true).default({}),
  auctionConfig: Joi.object().unknown(true).default({}),
});

const seasonUpdateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150),
  year: Joi.number().integer().min(2000).max(2100),
  registrationStart: Joi.date().iso().allow(null),
  registrationEnd: Joi.date().iso().allow(null),
  ageCutoffDate: Joi.date().iso().allow(null),
  categories: Joi.array().items(categorySchema).max(20),
  eligibility: Joi.object().unknown(true),
  teamConfig: Joi.object().unknown(true),
  auctionConfig: Joi.object().unknown(true),
}).min(1);

const linkSeasonSchema = Joi.object({
  competitionSeasonId: Joi.number().integer().positive().allow(null).required(),
});

const listQuerySchema = Joi.object({
  organizationId: Joi.number().integer().positive(),
  eventId: Joi.number().integer().positive(),
  seasonId: Joi.number().integer().positive(),
  workflowStatus: Joi.string().valid(...WORKFLOW_STATUSES),
  q: Joi.string().trim().max(120).allow(''),
  sort: Joi.string().valid('registered_at', 'full_name', 'workflow_status', 'registration_number', 'city').default('registered_at'),
  dir: Joi.string().valid('asc', 'desc').default('desc'),
  limit: Joi.number().integer().min(1).max(100).default(25),
  offset: Joi.number().integer().min(0).default(0),
});

const decisionSchema = Joi.object({
  action: Joi.string().valid(...DECISION_ACTIONS).required(),
  reason: Joi.string().trim().max(1000).allow('', null),
  notes: Joi.string().trim().max(2000).allow('', null),
  category: Joi.string().trim().max(80).allow('', null),
  reviewerId: Joi.number().integer().positive().allow(null),
  identityStatus: Joi.string().valid('UNVERIFIED', 'VERIFIED', 'REJECTED'),
  eligibilityStatus: Joi.string().valid('NOT_REVIEWED', 'ELIGIBLE', 'INELIGIBLE'),
  auctionEligibility: Joi.string().valid('NOT_REVIEWED', 'APPROVED', 'REJECTED'),
  override: Joi.boolean().default(false),
});

const bulkDecisionSchema = decisionSchema.keys({
  registrationIds: Joi.array().items(Joi.number().integer().positive()).min(1).max(100).required(),
});

const idParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

const searchQuerySchema = Joi.object({
  q: Joi.string().trim().min(2).max(120).required(),
  organizationId: Joi.number().integer().positive(),
});

const scopeQuerySchema = Joi.object({
  organizationId: Joi.number().integer().positive(),
});

module.exports = {
  organizationSchema,
  organizationUpdateSchema,
  seasonSchema,
  seasonUpdateSchema,
  linkSeasonSchema,
  listQuerySchema,
  decisionSchema,
  bulkDecisionSchema,
  idParamsSchema,
  searchQuerySchema,
  scopeQuerySchema,
};
