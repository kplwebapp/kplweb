const pool = require('../../config/database');
const ApiError = require('../../utils/ApiError');
const { PLATFORM_ROLES } = require('./constants');

const isPlatformAdmin = (user) => user?.roles?.some((role) => PLATFORM_ROLES.includes(role));

/** null means every organization. An array is the caller's membership. */
const accessibleOrganizationIds = async (user) => {
  if (isPlatformAdmin(user)) return null;
  const { rows } = await pool.query(
    'SELECT organization_id FROM organization_members WHERE user_id = $1',
    [user.id]
  );
  return rows.map((row) => row.organization_id);
};

const assertOrganization = async (user, organizationId) => {
  const scope = await accessibleOrganizationIds(user);
  if (scope === null) return;
  if (organizationId == null || !scope.includes(Number(organizationId))) {
    throw new ApiError(403, 'You do not have access to this organization.');
  }
};

const scopedOrganization = async (user, requestedId) => {
  const scope = await accessibleOrganizationIds(user);
  if (requestedId) {
    await assertOrganization(user, requestedId);
    return { organizationId: Number(requestedId), organizationIds: null };
  }
  if (scope === null) return { organizationId: null, organizationIds: null };
  return { organizationId: null, organizationIds: scope };
};

module.exports = {
  isPlatformAdmin,
  accessibleOrganizationIds,
  assertOrganization,
  scopedOrganization,
};
