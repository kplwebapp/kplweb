const { randomUUID } = require('crypto');
const service = require('./adminPortal.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const metaOf = (req) => ({
  ipAddress: req.ip || null,
  userAgent: req.get('user-agent') || null,
  requestId: req.get('x-request-id') || randomUUID(),
});

const dashboard = asyncHandler(async (req, res) => {
  const data = await service.dashboard(req.user, req.query.organizationId);
  return ApiResponse.success(res, data);
});

const context = asyncHandler(async (req, res) => {
  const data = await service.context(req.user);
  return ApiResponse.success(res, data);
});

const search = asyncHandler(async (req, res) => {
  const data = await service.search(req.user, req.query);
  return ApiResponse.success(res, data);
});

const listOrganizations = asyncHandler(async (req, res) => {
  const data = await service.listOrganizations(req.user);
  return ApiResponse.success(res, data);
});

const createOrganization = asyncHandler(async (req, res) => {
  const data = await service.createOrganization(req.user, req.body, metaOf(req));
  return ApiResponse.success(res, data, 'Organization created', 201);
});

const updateOrganization = asyncHandler(async (req, res) => {
  const data = await service.updateOrganization(req.user, Number(req.params.id), req.body, metaOf(req));
  return ApiResponse.success(res, data, 'Organization updated');
});

const listSeasons = asyncHandler(async (req, res) => {
  const data = await service.listSeasons(req.user, req.query.organizationId);
  return ApiResponse.success(res, data);
});

const createSeason = asyncHandler(async (req, res) => {
  const data = await service.createSeason(req.user, req.body, metaOf(req));
  return ApiResponse.success(res, data, 'Season created', 201);
});

const updateSeason = asyncHandler(async (req, res) => {
  const data = await service.updateSeason(req.user, Number(req.params.id), req.body, metaOf(req));
  return ApiResponse.success(res, data, 'Season updated');
});

const seasonAction = (status) => asyncHandler(async (req, res) => {
  const data = await service.changeSeasonStatus(req.user, Number(req.params.id), status, metaOf(req));
  return ApiResponse.success(res, data, `Season ${status.toLowerCase()}`);
});

const cloneSeason = asyncHandler(async (req, res) => {
  const data = await service.cloneSeason(req.user, Number(req.params.id), metaOf(req));
  return ApiResponse.success(res, data, 'Season cloned', 201);
});

const linkTournament = asyncHandler(async (req, res) => {
  const data = await service.linkTournament(
    req.user,
    Number(req.params.id),
    req.body.competitionSeasonId,
    metaOf(req)
  );
  return ApiResponse.success(res, data, 'Tournament season updated');
});

const listRegistrations = asyncHandler(async (req, res) => {
  const { rows, total } = await service.listRegistrations(req.user, req.query);
  return ApiResponse.paginated(res, rows, {
    total,
    limit: req.query.limit,
    offset: req.query.offset,
  });
});

const getRegistration = asyncHandler(async (req, res) => {
  const data = await service.getRegistration(req.user, Number(req.params.id));
  return ApiResponse.success(res, data);
});

const exportRegistrations = asyncHandler(async (req, res) => {
  const csv = await service.exportRegistrations(req.user, req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="kpl-registrations.csv"');
  res.status(200).send(csv);
});

const decide = asyncHandler(async (req, res) => {
  const data = await service.decide(req.user, Number(req.params.id), req.body, metaOf(req));
  return ApiResponse.success(res, data, 'Registration updated');
});

const bulkDecide = asyncHandler(async (req, res) => {
  const data = await service.bulkDecide(req.user, req.body, metaOf(req));
  return ApiResponse.success(res, data, 'Bulk registration action finished');
});

module.exports = {
  dashboard,
  context,
  search,
  listOrganizations,
  createOrganization,
  updateOrganization,
  listSeasons,
  createSeason,
  updateSeason,
  seasonAction,
  cloneSeason,
  linkTournament,
  listRegistrations,
  getRegistration,
  exportRegistrations,
  decide,
  bulkDecide,
};
