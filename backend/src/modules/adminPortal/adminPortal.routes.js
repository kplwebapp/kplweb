const { Router } = require('express');
const { authenticate } = require('../../middleware/auth');
const { authorize } = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const { PERMISSIONS } = require('@kpl/shared');
const controller = require('./adminPortal.controller');
const {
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
} = require('./adminPortal.validation');

const router = Router();

router.use(authenticate);

router.get('/context', authorize(PERMISSIONS.ADMIN_ACCESS), controller.context);
router.get('/search', authorize(PERMISSIONS.ADMIN_ACCESS), validate(searchQuerySchema, 'query'), controller.search);
router.get(
  '/dashboard',
  authorize(PERMISSIONS.DASHBOARD_READ),
  validate(scopeQuerySchema, 'query'),
  controller.dashboard
);

router.get('/organizations', authorize(PERMISSIONS.ORGANIZATIONS_READ), controller.listOrganizations);
router.post(
  '/organizations',
  authorize(PERMISSIONS.ORGANIZATIONS_WRITE),
  validate(organizationSchema),
  controller.createOrganization
);
router.patch(
  '/organizations/:id',
  authorize(PERMISSIONS.ORGANIZATIONS_WRITE),
  validate(idParamsSchema, 'params'),
  validate(organizationUpdateSchema),
  controller.updateOrganization
);

router.get(
  '/seasons',
  authorize(PERMISSIONS.SEASONS_READ),
  validate(scopeQuerySchema, 'query'),
  controller.listSeasons
);
router.post('/seasons', authorize(PERMISSIONS.SEASONS_WRITE), validate(seasonSchema), controller.createSeason);
router.patch(
  '/seasons/:id',
  authorize(PERMISSIONS.SEASONS_WRITE),
  validate(idParamsSchema, 'params'),
  validate(seasonUpdateSchema),
  controller.updateSeason
);
router.post('/seasons/:id/activate', authorize(PERMISSIONS.SEASONS_WRITE), validate(idParamsSchema, 'params'), controller.seasonAction('ACTIVE'));
router.post('/seasons/:id/close', authorize(PERMISSIONS.SEASONS_WRITE), validate(idParamsSchema, 'params'), controller.seasonAction('CLOSED'));
router.post('/seasons/:id/archive', authorize(PERMISSIONS.SEASONS_WRITE), validate(idParamsSchema, 'params'), controller.seasonAction('ARCHIVED'));
router.post('/seasons/:id/clone', authorize(PERMISSIONS.SEASONS_WRITE), validate(idParamsSchema, 'params'), controller.cloneSeason);

router.patch(
  '/tournaments/:id/season',
  authorize(PERMISSIONS.SEASONS_WRITE),
  validate(idParamsSchema, 'params'),
  validate(linkSeasonSchema),
  controller.linkTournament
);

router.get(
  '/registrations/export',
  authorize(PERMISSIONS.REGISTRATIONS_READ),
  validate(listQuerySchema, 'query'),
  controller.exportRegistrations
);
router.get(
  '/registrations',
  authorize(PERMISSIONS.REGISTRATIONS_READ),
  validate(listQuerySchema, 'query'),
  controller.listRegistrations
);
router.post(
  '/registrations/bulk',
  authorize(PERMISSIONS.REGISTRATIONS_APPROVE),
  validate(bulkDecisionSchema),
  controller.bulkDecide
);
router.get(
  '/registrations/:id',
  authorize(PERMISSIONS.REGISTRATIONS_READ),
  validate(idParamsSchema, 'params'),
  controller.getRegistration
);
router.post(
  '/registrations/:id/decision',
  authorize(PERMISSIONS.REGISTRATIONS_APPROVE),
  validate(idParamsSchema, 'params'),
  validate(decisionSchema),
  controller.decide
);

module.exports = router;
