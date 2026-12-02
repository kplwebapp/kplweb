const pool = require('../../config/database');
const ApiError = require('../../utils/ApiError');
const slugify = require('../../utils/slugify');
const logger = require('../../utils/logger');
const { sendEmail, sendWhatsApp } = require('../../services/notifications');
const repo = require('./adminPortal.repository');
const { assertOrganization, scopedOrganization, isPlatformAdmin } = require('./adminPortal.scope');
const { OFFICIAL_CATEGORIES, WORKFLOW_LABELS } = require('./constants');

const REASON_REQUIRED = new Set(['reject', 'request_info', 'withdraw', 'cancel']);

const blankToNull = (value) => {
  const text = value == null ? '' : String(value).trim();
  return text || null;
};

const categoriesOf = (row) => (Array.isArray(row?.categories) ? row.categories : []);

const ruleFailure = (row, categoryName) => {
  const rule = categoriesOf(row).find((item) => item.name === categoryName);
  if (!rule) return null;
  if (rule.minAge != null && (row.age_at_cutoff == null || Number(row.age_at_cutoff) < rule.minAge)) {
    return `${row.full_name} does not meet the minimum age configured for ${categoryName}.`;
  }
  if (rule.maxAge != null && (row.age_at_cutoff == null || Number(row.age_at_cutoff) > rule.maxAge)) {
    return `${row.full_name} does not meet the maximum age configured for ${categoryName}.`;
  }
  if (Array.isArray(rule.genders) && rule.genders.length && !rule.genders.includes(row.gender)) {
    return `${row.full_name} does not meet the gender rule configured for ${categoryName}.`;
  }
  return null;
};

const categoryHint = (row) => {
  const bounded = categoriesOf(row).filter(
    (rule) => rule.minAge != null || rule.maxAge != null || (rule.genders || []).length
  );
  const matches = bounded.filter((rule) => !ruleFailure(row, rule.name));
  return matches.length === 1 ? matches[0].name : null;
};

const legacyStatus = (workflow) => {
  if (workflow === 'APPROVED') return 'CONFIRMED';
  if (workflow === 'REJECTED' || workflow === 'CANCELLED') return 'REJECTED';
  return 'PENDING_APPROVAL';
};

const withTransaction = async (work) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const uniqueSlug = async (client, name, excludeId = null) => {
  const base = slugify(name, 'organization');
  let slug = base;
  for (let n = 2; n < 50; n += 1) {
    const { rows } = await client.query(
      `SELECT organization_id FROM organizations
       WHERE slug = $1 AND ($2::int IS NULL OR organization_id <> $2)`,
      [slug, excludeId]
    );
    if (!rows.length) return slug;
    slug = `${base}-${n}`;
  }
  throw new ApiError(409, 'Choose a different organization name.');
};

const presentRegistration = (row, extra = {}) => ({
  ...row,
  payment_amount: row.payment_amount != null ? Number(row.payment_amount) : null,
  age_at_cutoff: row.age_at_cutoff == null ? null : Number(row.age_at_cutoff),
  category_hint: categoryHint(row),
  category_hint_note: 'Age is calculated from the season cutoff. Category assignment stays with the organiser.',
  ...extra,
});

const notifyPlayer = async (row, workflowStatus, reason) => {
  const label = WORKFLOW_LABELS[workflowStatus] || workflowStatus;
  const title = `Registration ${label}`;
  const message = [
    `Your registration ${row.registration_number} for ${row.tournament_title} is now ${label}.`,
    reason ? `Reason: ${reason}` : null,
  ].filter(Boolean).join(' ');
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, 'REGISTRATION')`,
      [row.user_id, title, message]
    );
    await Promise.all([
      sendEmail({
        to: row.email,
        subject: `KPL registration ${label}`,
        text: `Hi ${row.full_name || 'Player'},\n\n${message}\n\n— Kansara Premier League`,
      }),
      sendWhatsApp({ mobile: row.mobile, message: `KPL: ${message}` }),
    ]);
  } catch (error) {
    logger.error('Registration notification failed', { registrationId: row.registration_id, message: error.message });
  }
};

const planDecision = async (client, row, body) => {
  const reason = (body.reason || '').trim();
  if (REASON_REQUIRED.has(body.action) && !reason) {
    throw new ApiError(400, 'A reason is required for this action.');
  }
  if (body.override && !reason) {
    throw new ApiError(400, 'An exceptional override requires a reason.');
  }

  const patch = {};
  let nextStatus = row.workflow_status;
  let eligibilityDecision = null;

  if (['withdraw', 'cancel', 'waitlist', 'request_info'].includes(body.action) && row.workflow_status === 'APPROVED' && !body.override) {
    throw new ApiError(400, 'Changing an approved registration requires an override reason.');
  }

  if (body.action === 'approve') {
    if (row.workflow_status === 'APPROVED') throw new ApiError(400, 'This registration is already approved.');
    if (['REJECTED', 'CANCELLED', 'WITHDRAWN'].includes(row.workflow_status) && !body.override) {
      throw new ApiError(400, 'Approving a closed registration requires an override reason.');
    }
    if (row.payment_required && !['PAYMENT_SUBMITTED', 'PAYMENT_CONFIRMED'].includes(row.payment_status)) {
      throw new ApiError(400, 'Wait until the player submits payment before approving this registration.');
    }
    nextStatus = 'APPROVED';
    patch.status = 'CONFIRMED';
    patch.workflowStatus = 'APPROVED';
    if (row.payment_required) {
      patch.paymentStatus = 'PAYMENT_CONFIRMED';
      patch.confirmPayment = true;
    }
  } else if (body.action === 'reject') {
    if (row.workflow_status === 'REJECTED') throw new ApiError(400, 'This registration is already rejected.');
    if (row.workflow_status === 'APPROVED' && !body.override) {
      throw new ApiError(400, 'Rejecting an approved registration requires an override reason.');
    }
    nextStatus = 'REJECTED';
    patch.status = 'REJECTED';
    patch.workflowStatus = 'REJECTED';
    patch.setReason = true;
    patch.reason = reason;
    if (row.payment_required && row.payment_status === 'PAYMENT_SUBMITTED') patch.paymentStatus = 'PAYMENT_REJECTED';
  } else if (body.action === 'request_info') {
    nextStatus = 'INFO_REQUIRED';
    patch.status = legacyStatus(nextStatus);
    patch.workflowStatus = nextStatus;
    patch.setReason = true;
    patch.reason = reason;
  } else if (body.action === 'waitlist') {
    if (row.workflow_status === 'WAITLISTED') throw new ApiError(400, 'This registration is already waitlisted.');
    nextStatus = 'WAITLISTED';
    patch.status = legacyStatus(nextStatus);
    patch.workflowStatus = nextStatus;
  } else if (body.action === 'withdraw') {
    if (row.workflow_status === 'WITHDRAWN') throw new ApiError(400, 'This registration is already withdrawn.');
    nextStatus = 'WITHDRAWN';
    patch.status = legacyStatus(nextStatus);
    patch.workflowStatus = nextStatus;
    patch.setReason = true;
    patch.reason = reason;
  } else if (body.action === 'cancel') {
    if (row.workflow_status === 'CANCELLED') throw new ApiError(400, 'This registration is already cancelled.');
    nextStatus = 'CANCELLED';
    patch.status = legacyStatus(nextStatus);
    patch.workflowStatus = nextStatus;
    patch.setReason = true;
    patch.reason = reason;
  } else if (body.action === 'verify_identity') {
    if (!body.identityStatus) throw new ApiError(400, 'Choose an identity status.');
    patch.identityStatus = body.identityStatus;
    eligibilityDecision = `identity:${body.identityStatus}`;
  } else if (body.action === 'set_eligibility') {
    if (!body.eligibilityStatus) throw new ApiError(400, 'Choose an eligibility status.');
    patch.eligibilityStatus = body.eligibilityStatus;
    eligibilityDecision = `eligibility:${body.eligibilityStatus}`;
  } else if (body.action === 'set_auction_eligibility') {
    if (!body.auctionEligibility) throw new ApiError(400, 'Choose an auction eligibility decision.');
    patch.auctionEligibility = body.auctionEligibility;
    eligibilityDecision = `auction:${body.auctionEligibility}`;
    if (body.auctionEligibility === 'REJECTED' && !reason) {
      throw new ApiError(400, 'A reason is required to reject auction eligibility.');
    }
  } else if (body.action === 'assign_category') {
    const category = (body.category || '').trim();
    if (!category) throw new ApiError(400, 'Choose a competition category.');
    if (!row.competition_season_id) {
      throw new ApiError(400, 'Attach this tournament to a season before assigning a category.');
    }
    const names = categoriesOf(row).map((item) => item.name);
    if (!names.includes(category)) throw new ApiError(400, 'That category is not configured for this season.');
    const failure = ruleFailure(row, category);
    if (failure && !body.override) throw new ApiError(400, failure);
    if (row.is_official_kpl) {
      const conflict = await repo.categoryConflict(client, {
        userId: row.user_id,
        seasonId: row.competition_season_id,
        registrationId: row.registration_id,
        category,
      });
      if (conflict) {
        throw new ApiError(
          400,
          `${row.full_name} is already assigned to ${conflict.assigned_category} (${conflict.title}) in this official KPL season.`
        );
      }
    }
    patch.setCategory = true;
    patch.category = category;
    eligibilityDecision = `category:${category}`;
  } else if (body.action === 'assign_reviewer') {
    if (!body.reviewerId) throw new ApiError(400, 'Choose a reviewer.');
    if (!(await repo.userIsActive(body.reviewerId))) throw new ApiError(400, 'Reviewer must be an active user.');
    patch.setReviewer = true;
    patch.reviewerId = body.reviewerId;
    eligibilityDecision = `reviewer:${body.reviewerId}`;
  } else if (body.action === 'add_note') {
    if (!(body.notes || '').trim()) throw new ApiError(400, 'Enter an internal note.');
  } else {
    throw new ApiError(400, 'Unsupported action.');
  }

  if ((body.notes || '').trim()) {
    const line = `[${new Date().toISOString()}] ${(body.notes || '').trim()}`;
    patch.internalNotes = row.internal_notes ? `${row.internal_notes}\n${line}` : line;
  }

  return { patch, nextStatus, reason, eligibilityDecision };
};

const service = {
  dashboard: async (user, organizationId) => {
    const scope = await scopedOrganization(user, organizationId);
    return repo.dashboard(scope);
  },

  context: async (user) => {
    const scope = await scopedOrganization(user);
    return repo.context({ organizationIds: scope.organizationIds, userId: user.id });
  },

  search: async (user, { q, organizationId }) => {
    const scope = await scopedOrganization(user, organizationId);
    return repo.search({ q, ...scope });
  },

  listOrganizations: async (user) => {
    const scope = await scopedOrganization(user);
    return repo.listOrganizations(scope.organizationIds);
  },

  createOrganization: async (user, body, meta) => {
    if (!isPlatformAdmin(user)) throw new ApiError(403, 'Only a platform administrator can create an organization.');
    return withTransaction(async (client) => {
      const slug = await uniqueSlug(client, body.name);
      const organization = await repo.insertOrganization(client, [
        body.name.trim(),
        slug,
        blankToNull(body.logoUrl),
        blankToNull(body.contactPerson),
        blankToNull(body.contactEmail),
        blankToNull(body.contactPhone),
        blankToNull(body.address),
        blankToNull(body.country),
        blankToNull(body.state),
        blankToNull(body.city),
        body.status || 'ACTIVE',
        user.id,
      ]);
      const adminIds = body.administratorUserIds || [];
      for (const userId of adminIds) {
        if (!(await repo.userIsActive(userId))) throw new ApiError(400, `User ${userId} is not an active administrator.`);
      }
      await repo.replaceAdministrators(client, organization.organization_id, adminIds);
      await repo.insertAudit(client, {
        userId: user.id,
        organizationId: organization.organization_id,
        action: 'organization.create',
        entityType: 'organization',
        entityId: organization.organization_id,
        newValues: { name: organization.name, slug: organization.slug, status: organization.status },
        ...meta,
        result: 'SUCCESS',
      });
      return organization;
    });
  },

  updateOrganization: async (user, id, body, meta) => {
    if (!isPlatformAdmin(user)) throw new ApiError(403, 'Only a platform administrator can edit an organization.');
    const existing = await repo.findOrganization(id);
    if (!existing) throw new ApiError(404, 'Organization not found');
    return withTransaction(async (client) => {
      const slug = body.name ? await uniqueSlug(client, body.name, id) : existing.slug;
      const updated = await repo.updateOrganization(client, id, [
        (body.name || existing.name).trim(),
        body.name ? slug : existing.slug,
        body.logoUrl !== undefined ? blankToNull(body.logoUrl) : existing.logo_url,
        body.contactPerson !== undefined ? blankToNull(body.contactPerson) : existing.contact_person,
        body.contactEmail !== undefined ? blankToNull(body.contactEmail) : existing.contact_email,
        body.contactPhone !== undefined ? blankToNull(body.contactPhone) : existing.contact_phone,
        body.address !== undefined ? blankToNull(body.address) : existing.address,
        body.country !== undefined ? blankToNull(body.country) : existing.country,
        body.state !== undefined ? blankToNull(body.state) : existing.state,
        body.city !== undefined ? blankToNull(body.city) : existing.city,
        body.status || existing.status,
      ]);
      if (body.administratorUserIds) {
        for (const userId of body.administratorUserIds) {
          if (!(await repo.userIsActive(userId))) throw new ApiError(400, `User ${userId} is not an active administrator.`);
        }
        await repo.replaceAdministrators(client, id, body.administratorUserIds);
      }
      await repo.insertAudit(client, {
        userId: user.id,
        organizationId: id,
        action: 'organization.update',
        entityType: 'organization',
        entityId: id,
        oldValues: { name: existing.name, status: existing.status },
        newValues: { name: updated.name, status: updated.status },
        ...meta,
      });
      return updated;
    });
  },

  listSeasons: async (user, organizationId) => {
    const scope = await scopedOrganization(user, organizationId);
    return repo.listSeasons(scope.organizationIds, scope.organizationId);
  },

  createSeason: async (user, body, meta) => {
    await assertOrganization(user, body.organizationId);
    const organization = await repo.findOrganization(body.organizationId);
    if (!organization) throw new ApiError(404, 'Organization not found');
    const categories = body.categories?.length
      ? body.categories
      : organization.is_official_kpl
        ? OFFICIAL_CATEGORIES
        : [];
    try {
      return await withTransaction(async (client) => {
        const season = await repo.insertSeason(client, [
          body.organizationId,
          body.name.trim(),
          body.year,
          body.registrationStart || null,
          body.registrationEnd || null,
          body.ageCutoffDate || null,
          JSON.stringify(categories),
          JSON.stringify(body.eligibility || {}),
          JSON.stringify(body.teamConfig || {}),
          JSON.stringify(body.auctionConfig || {}),
          null,
          user.id,
        ]);
        await repo.insertAudit(client, {
          userId: user.id,
          organizationId: body.organizationId,
          action: 'season.create',
          entityType: 'competition_season',
          entityId: season.competition_season_id,
          newValues: { name: season.name, year: season.year, status: season.status },
          ...meta,
        });
        return season;
      });
    } catch (error) {
      if (error.code === '23505') throw new ApiError(409, 'A season with this name already exists for that year.');
      throw error;
    }
  },

  updateSeason: async (user, id, body, meta) => {
    const existing = await repo.findSeason(id);
    if (!existing) throw new ApiError(404, 'Season not found');
    await assertOrganization(user, existing.organization_id);
    if (['CLOSED', 'ARCHIVED'].includes(existing.status)) {
      throw new ApiError(400, 'Closed and archived seasons stay unchanged. Create or clone a season instead.');
    }
    try {
      return await withTransaction(async (client) => {
        const season = await repo.updateSeason(client, id, [
          (body.name || existing.name).trim(),
          body.year || existing.year,
          body.registrationStart !== undefined ? body.registrationStart : existing.registration_start,
          body.registrationEnd !== undefined ? body.registrationEnd : existing.registration_end,
          body.ageCutoffDate !== undefined ? body.ageCutoffDate : existing.age_cutoff_date,
          JSON.stringify(body.categories || existing.categories || []),
          JSON.stringify(body.eligibility || existing.eligibility || {}),
          JSON.stringify(body.teamConfig || existing.team_config || {}),
          JSON.stringify(body.auctionConfig || existing.auction_config || {}),
        ]);
        await repo.insertAudit(client, {
          userId: user.id,
          organizationId: existing.organization_id,
          action: 'season.update',
          entityType: 'competition_season',
          entityId: id,
          oldValues: { name: existing.name, status: existing.status },
          newValues: { name: season.name, status: season.status },
          ...meta,
        });
        return season;
      });
    } catch (error) {
      if (error.code === '23505') throw new ApiError(409, 'A season with this name already exists for that year.');
      throw error;
    }
  },

  changeSeasonStatus: async (user, id, status, meta) => {
    const existing = await repo.findSeason(id);
    if (!existing) throw new ApiError(404, 'Season not found');
    await assertOrganization(user, existing.organization_id);
    if (status === 'ACTIVE' && existing.status !== 'DRAFT') {
      throw new ApiError(400, 'Only a draft season can be activated.');
    }
    if (status === 'CLOSED' && existing.status !== 'ACTIVE') {
      throw new ApiError(400, 'Only an active season can be closed.');
    }
    if (status === 'ARCHIVED' && !['DRAFT', 'CLOSED'].includes(existing.status)) {
      throw new ApiError(400, 'Close the active season before archiving it.');
    }
    try {
      return await withTransaction(async (client) => {
        if (status === 'ACTIVE') {
          const other = await repo.activeSeason(client, existing.organization_id, id);
          if (other) {
            throw new ApiError(409, `Close ${other.name} before activating another season.`);
          }
        }
        const season = await repo.setSeasonStatus(client, id, status);
        await repo.insertAudit(client, {
          userId: user.id,
          organizationId: existing.organization_id,
          action: `season.${status.toLowerCase()}`,
          entityType: 'competition_season',
          entityId: id,
          oldValues: { status: existing.status },
          newValues: { status },
          ...meta,
        });
        return season;
      });
    } catch (error) {
      if (error.code === '23505') throw new ApiError(409, 'Close the active season before activating another.');
      throw error;
    }
  },

  cloneSeason: async (user, id, meta) => {
    const existing = await repo.findSeason(id);
    if (!existing) throw new ApiError(404, 'Season not found');
    await assertOrganization(user, existing.organization_id);
    return withTransaction(async (client) => {
      let name = `${existing.name} copy`;
      for (let n = 2; n < 20; n += 1) {
        const { rows } = await client.query(
          `SELECT 1 FROM competition_seasons WHERE organization_id = $1 AND year = $2 AND name = $3`,
          [existing.organization_id, existing.year, name]
        );
        if (!rows.length) break;
        name = `${existing.name} copy ${n}`;
      }
      const season = await repo.insertSeason(client, [
        existing.organization_id,
        name,
        existing.year,
        existing.registration_start,
        existing.registration_end,
        existing.age_cutoff_date,
        JSON.stringify(existing.categories || []),
        JSON.stringify(existing.eligibility || {}),
        JSON.stringify(existing.team_config || {}),
        JSON.stringify(existing.auction_config || {}),
        existing.competition_season_id,
        user.id,
      ]);
      await repo.insertAudit(client, {
        userId: user.id,
        organizationId: existing.organization_id,
        action: 'season.clone',
        entityType: 'competition_season',
        entityId: season.competition_season_id,
        oldValues: { sourceId: existing.competition_season_id },
        newValues: { name: season.name, status: season.status },
        ...meta,
      });
      return season;
    });
  },

  linkTournament: async (user, eventId, competitionSeasonId, meta) => {
    const event = await repo.findEvent(eventId);
    if (!event || event.kind !== 'TOURNAMENT') throw new ApiError(404, 'Tournament not found');
    if (competitionSeasonId == null) {
      await assertOrganization(user, event.organization_id);
      return withTransaction(async (client) => {
        const linked = await repo.linkTournament(client, eventId, null, event.organization_id);
        await repo.insertAudit(client, {
          userId: user.id,
          organizationId: event.organization_id,
          action: 'tournament.unlink_season',
          entityType: 'event',
          entityId: eventId,
          oldValues: { competitionSeasonId: event.competition_season_id },
          newValues: { competitionSeasonId: null },
          ...meta,
        });
        return linked;
      });
    }
    const season = await repo.findSeason(competitionSeasonId);
    if (!season) throw new ApiError(404, 'Season not found');
    await assertOrganization(user, season.organization_id);
    if (event.organization_id && event.organization_id !== season.organization_id) {
      throw new ApiError(400, 'This tournament belongs to a different organization.');
    }
    return withTransaction(async (client) => {
      const linked = await repo.linkTournament(client, eventId, competitionSeasonId, season.organization_id);
      await repo.insertAudit(client, {
        userId: user.id,
        organizationId: season.organization_id,
        action: 'tournament.link_season',
        entityType: 'event',
        entityId: eventId,
        newValues: { competitionSeasonId, tournament: event.title },
        ...meta,
      });
      return linked;
    });
  },

  listRegistrations: async (user, filters) => {
    const scope = await scopedOrganization(user, filters.organizationId);
    return repo.listRegistrations({ ...filters, ...scope });
  },

  getRegistration: async (user, id) => {
    const row = await repo.findRegistration(id);
    if (!row) throw new ApiError(404, 'Registration not found');
    await assertOrganization(user, row.organization_id);
    const [decisions, previous] = await Promise.all([
      repo.decisions(id),
      repo.previousRegistrations(row.user_id, id),
    ]);
    return presentRegistration(row, { decisions, previous_registrations: previous });
  },

  exportRegistrations: async (user, filters) => {
    const scope = await scopedOrganization(user, filters.organizationId);
    const rows = await repo.listRegistrationsForExport({ ...filters, ...scope });
    const header = [
      'Registration number', 'Player', 'Tournament', 'Workflow status', 'Age at cutoff',
      'Gender', 'Mobile', 'City', 'Batting', 'Bowling', 'Assigned category',
      'Eligibility', 'Auction eligibility', 'Identity', 'Payment status', 'Registered at',
    ];
    const lines = rows.map((row) => [
      row.registration_number, row.full_name, row.tournament_title, row.workflow_status,
      row.age_at_cutoff ?? '', row.gender ?? '', row.mobile ?? '', row.city ?? '',
      row.batting_style ?? '', row.bowling_style ?? '', row.assigned_category ?? '',
      row.eligibility_status, row.auction_eligibility, row.identity_status, row.payment_status,
      row.registered_at ? new Date(row.registered_at).toISOString() : '',
    ]);
    const csv = [header, ...lines]
      .map((cells) => cells.map((cell) => {
        const text = String(cell ?? '');
        const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
        return `"${safe.replaceAll('"', '""')}"`;
      }).join(','))
      .join('\n');
    return csv;
  },

  decide: async (user, registrationId, body, meta) => {
    const outcome = await withTransaction(async (client) => {
      const row = await repo.lockRegistration(client, registrationId);
      if (!row) throw new ApiError(404, 'Registration not found');
      await assertOrganization(user, row.organization_id);
      const plan = await planDecision(client, row, body);
      const updated = await repo.applyDecision(client, registrationId, { ...plan.patch, actorUserId: user.id });
      await repo.insertDecision(client, {
        registrationId,
        actorUserId: user.id,
        previousStatus: row.workflow_status,
        newStatus: plan.nextStatus,
        reason: plan.reason || null,
        internalNotes: (body.notes || '').trim() || null,
        eligibilityDecision: plan.eligibilityDecision,
        requestId: meta.requestId,
      });
      await repo.insertAudit(client, {
        userId: user.id,
        organizationId: row.organization_id,
        action: `registration.${body.action}`,
        entityType: 'tournament_registration',
        entityId: registrationId,
        oldValues: {
          workflowStatus: row.workflow_status,
          auctionEligibility: row.auction_eligibility,
          assignedCategory: row.assigned_category,
          identityStatus: row.identity_status,
          eligibilityStatus: row.eligibility_status,
        },
        newValues: {
          workflowStatus: updated.workflow_status,
          auctionEligibility: updated.auction_eligibility,
          assignedCategory: updated.assigned_category,
        },
        reason: plan.reason || null,
        ...meta,
      });
      return { row, nextStatus: plan.nextStatus, reason: plan.reason, changed: plan.nextStatus !== row.workflow_status };
    });
    if (outcome.changed) await notifyPlayer(outcome.row, outcome.nextStatus, outcome.reason);
    return service.getRegistration(user, registrationId);
  },

  bulkDecide: async (user, body, meta) => {
    const succeeded = [];
    const failed = [];
    for (const registrationId of body.registrationIds) {
      try {
        const row = await service.decide(user, registrationId, body, meta);
        succeeded.push({
          registrationId,
          workflowStatus: row.workflow_status,
          registrationNumber: row.registration_number,
        });
      } catch (error) {
        if (!(error instanceof ApiError)) {
          logger.error('Bulk registration action failed', { registrationId, message: error.message });
        }
        failed.push({
          registrationId,
          message: error instanceof ApiError ? error.message : 'This registration could not be updated.',
        });
      }
    }
    return { succeeded, failed };
  },
};

module.exports = service;
