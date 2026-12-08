const pool = require('../config/database');
const ApiError = require('../utils/ApiError');
const { getUserPermissions } = require('./authorize');
const { PERMISSIONS } = require('@kpl/shared');

/** True when the member has an approved tournament registration. */
async function hasApprovedRegistration(userId) {
  const { rows } = await pool.query(
    `SELECT 1
     FROM tournament_registrations
     WHERE user_id = $1 AND workflow_status = 'APPROVED'
     LIMIT 1`,
    [userId],
  );
  return rows.length > 0;
}

/** Approved players, plus staff who can administer auctions (for live-board preview). */
async function canViewPublicAuction(user) {
  if (!user?.id) return false;
  if (user.roles?.includes('SUPER_ADMIN')) return true;

  let permissions = user.permissions;
  if (!permissions) {
    permissions = await getUserPermissions(user.id);
    user.permissions = permissions;
  }
  if (permissions.includes(PERMISSIONS.AUCTIONS_READ)) return true;

  return hasApprovedRegistration(user.id);
}

const requireAuctionViewer = async (req, res, next) => {
  try {
    if (!req.user) throw new ApiError(401, 'Authentication required');
    const allowed = await canViewPublicAuction(req.user);
    if (!allowed) {
      throw new ApiError(
        403,
        'Auction viewing is limited to approved tournament players. Complete registration and wait for approval.',
      );
    }
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  canViewPublicAuction,
  hasApprovedRegistration,
  requireAuctionViewer,
};
