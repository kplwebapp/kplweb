const pool = require('../../config/database');

const SORTS = Object.freeze({
  registered_at: 'tr.registered_at',
  full_name: 'u.full_name',
  workflow_status: 'tr.workflow_status',
  registration_number: 'tr.registration_number',
  city: 'u.city',
});

const REGISTRATION_FROM = `
  FROM tournament_registrations tr
  JOIN users u ON u.user_id = tr.user_id
  JOIN events e ON e.event_id = tr.event_id
  LEFT JOIN organizations o ON o.organization_id = e.organization_id
  LEFT JOIN competition_seasons cs ON cs.competition_season_id = e.competition_season_id
  LEFT JOIN users reviewer ON reviewer.user_id = tr.reviewer_id
  LEFT JOIN players pl ON pl.user_id = u.user_id
  LEFT JOIN LATERAL (
    SELECT answers FROM member_persona_profiles
    WHERE user_id = u.user_id AND persona_type = 'cricketer'
    ORDER BY persona_profile_id
    LIMIT 1
  ) skills ON TRUE
`;

const REGISTRATION_COLUMNS = `
  tr.registration_id, tr.registration_number, tr.event_id, tr.user_id, tr.status,
  tr.workflow_status, tr.registered_at, tr.payment_required, tr.payment_amount, tr.payment_status,
  tr.preferred_category, tr.assigned_category, tr.eligibility_status, tr.auction_eligibility,
  tr.identity_status, tr.rejection_reason, tr.internal_notes, tr.reviewer_id,
  u.full_name, u.first_name, u.last_name, u.email, u.mobile, u.gender, u.city, u.profile_photo, u.dob,
  e.title AS tournament_title, e.organization_id, e.competition_season_id,
  o.name AS organization_name, o.is_official_kpl,
  cs.name AS season_name, cs.age_cutoff_date, cs.categories, cs.status AS season_status,
  reviewer.full_name AS reviewer_name,
  pl.player_id, pl.player_role,
  skills.answers->>'batting_style' AS batting_style,
  skills.answers->>'bowling_style' AS bowling_style,
  skills.answers->>'is_wicketkeeper' AS is_wicketkeeper,
  CASE
    WHEN u.dob IS NULL OR cs.age_cutoff_date IS NULL THEN NULL
    ELSE EXTRACT(YEAR FROM age(cs.age_cutoff_date, u.dob))::int
  END AS age_at_cutoff
`;

const orgFilter = (organizationId, organizationIds, params, column = 'e.organization_id') => {
  if (organizationId) {
    params.push(organizationId);
    return `${column} = $${params.length}`;
  }
  if (organizationIds) {
    params.push(organizationIds);
    return `${column} = ANY($${params.length}::int[])`;
  }
  return 'TRUE';
};

const buildRegistrationWhere = (filters) => {
  const params = [];
  const where = [orgFilter(filters.organizationId, filters.organizationIds, params)];
  if (filters.eventId) {
    params.push(filters.eventId);
    where.push(`tr.event_id = $${params.length}`);
  }
  if (filters.seasonId) {
    params.push(filters.seasonId);
    where.push(`e.competition_season_id = $${params.length}`);
  }
  if (filters.workflowStatus) {
    params.push(filters.workflowStatus);
    where.push(`tr.workflow_status = $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${filters.q}%`);
    const p = `$${params.length}`;
    where.push(`(
      u.full_name ILIKE ${p} OR u.mobile ILIKE ${p} OR u.email ILIKE ${p}
      OR tr.registration_number ILIKE ${p} OR u.city ILIKE ${p}
    )`);
  }
  return { where: where.join(' AND '), params };
};

const repository = {
  dashboard: async ({ organizationId, organizationIds }) => {
    if (Array.isArray(organizationIds) && organizationIds.length === 0) {
      return {
        totals: {
          totalPlayers: 0, verifiedPlayers: 0, registeredPlayers: 0, pendingApprovals: 0,
          approvedPlayers: 0, rejectedPlayers: 0, activeSeasons: 0, activeTournaments: 0,
          registeredTeams: 0, upcomingMatches: 0, liveMatches: 0, completedMatches: 0,
          upcomingAuctions: 0, liveAuctions: 0, pendingResultApprovals: 0, pendingTeamAllocations: 0,
        },
        registrationTrend: [],
        categoryRegistrations: [],
        genderParticipation: [],
        tournamentParticipation: [],
        teamDistribution: [],
        matchCompletion: [],
        auctionSpending: [],
        tournamentPerformance: [],
      };
    }
    return repository.dashboardCounts({ organizationId, organizationIds });
  },

  dashboardCounts: async ({ organizationId, organizationIds }) => {
    const scoped = organizationId != null || organizationIds != null;
    const params = [organizationId, organizationIds];
    const eventScope = `(
      ($1::int IS NULL AND $2::int[] IS NULL)
      OR e.organization_id = $1
      OR e.organization_id = ANY($2::int[])
    )`;
    const seasonScope = `(
      ($1::int IS NULL AND $2::int[] IS NULL)
      OR s.organization_id = $1
      OR s.organization_id = ANY($2::int[])
    )`;

    const totals = await pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM players p
            WHERE NOT $3::boolean OR EXISTS (
              SELECT 1 FROM tournament_registrations tr
              JOIN events e ON e.event_id = tr.event_id
              WHERE tr.user_id = p.user_id AND ${eventScope}
            )) AS total_players,
         (SELECT COUNT(*)::int FROM players p
            JOIN users u ON u.user_id = p.user_id
            WHERE (u.email_verified IS TRUE OR EXISTS (
              SELECT 1 FROM tournament_registrations tr
              WHERE tr.user_id = p.user_id AND tr.identity_status = 'VERIFIED'
            ))
            AND (NOT $3::boolean OR EXISTS (
              SELECT 1 FROM tournament_registrations tr
              JOIN events e ON e.event_id = tr.event_id
              WHERE tr.user_id = p.user_id AND ${eventScope}
            ))) AS verified_players,
         (SELECT COUNT(DISTINCT tr.user_id)::int
            FROM tournament_registrations tr
            JOIN events e ON e.event_id = tr.event_id
            WHERE ${eventScope}) AS registered_players,
         (SELECT COUNT(*)::int FROM tournament_registrations tr
            JOIN events e ON e.event_id = tr.event_id
            WHERE ${eventScope}
              AND tr.workflow_status IN ('SUBMITTED','PENDING_REVIEW','UNDER_REVIEW','INFO_REQUIRED')) AS pending_approvals,
         (SELECT COUNT(*)::int FROM tournament_registrations tr
            JOIN events e ON e.event_id = tr.event_id
            WHERE ${eventScope} AND tr.workflow_status = 'APPROVED') AS approved_players,
         (SELECT COUNT(*)::int FROM tournament_registrations tr
            JOIN events e ON e.event_id = tr.event_id
            WHERE ${eventScope} AND tr.workflow_status = 'REJECTED') AS rejected_players,
         (SELECT COUNT(*)::int FROM competition_seasons s
            WHERE s.status = 'ACTIVE' AND ${seasonScope}) AS active_seasons,
         (SELECT COUNT(*)::int FROM events e
            WHERE e.kind = 'TOURNAMENT' AND NOT e.is_archived AND ${eventScope}
              AND (e.event_date IS NULL OR COALESCE(e.end_date, e.event_date) >= CURRENT_DATE)) AS active_tournaments,
         (SELECT COUNT(DISTINCT tt.team_id)::int
            FROM tournament_teams tt
            JOIN events e ON e.event_id = tt.event_id
            WHERE ${eventScope}) AS registered_teams,
         (SELECT COUNT(*)::int FROM tournament_matches m
            JOIN events e ON e.event_id = m.event_id
            WHERE m.status = 'SCHEDULED' AND ${eventScope}
              AND (m.match_date IS NULL OR m.match_date >= CURRENT_DATE)) AS upcoming_matches,
         (SELECT COUNT(*)::int FROM matches
            WHERE status = 'LIVE' AND NOT $3::boolean) AS live_matches,
         (SELECT COUNT(*)::int FROM tournament_matches m
            JOIN events e ON e.event_id = m.event_id
            WHERE m.status = 'COMPLETED' AND ${eventScope}) AS completed_matches,
         (SELECT COUNT(*)::int FROM auctions a
            LEFT JOIN events e ON e.event_id = a.event_id
            WHERE a.status IN ('DRAFT','READY','UPCOMING')
              AND (NOT $3::boolean OR (e.event_id IS NOT NULL AND ${eventScope}))) AS upcoming_auctions,
         (SELECT COUNT(*)::int FROM auctions a
            LEFT JOIN events e ON e.event_id = a.event_id
            WHERE a.status IN ('LIVE','PAUSED')
              AND (NOT $3::boolean OR (e.event_id IS NOT NULL AND ${eventScope}))) AS live_auctions,
         (SELECT COUNT(*)::int FROM tournament_matches m
            JOIN events e ON e.event_id = m.event_id
            WHERE m.result_review_status IN ('SUBMITTED','UNDER_REVIEW') AND ${eventScope}) AS pending_result_approvals,
         (SELECT COUNT(*)::int FROM tournament_registrations tr
            JOIN events e ON e.event_id = tr.event_id
            WHERE tr.workflow_status = 'APPROVED' AND ${eventScope}
              AND NOT EXISTS (
                SELECT 1 FROM players p
                JOIN team_players tp ON tp.player_id = p.player_id AND tp.is_active
                WHERE p.user_id = tr.user_id
              )) AS pending_team_allocations`,
      [...params, scoped]
    );

    const [trend, categories, gender, tournaments, teams, matches, spending, performance] = await Promise.all([
      pool.query(
        `WITH months AS (
           SELECT generate_series(date_trunc('month', CURRENT_DATE) - INTERVAL '11 months',
                                  date_trunc('month', CURRENT_DATE), INTERVAL '1 month') AS month
         )
         SELECT to_char(months.month, 'YYYY-MM') AS month, COUNT(tr.registration_id)::int AS count
         FROM months
         LEFT JOIN tournament_registrations tr ON date_trunc('month', tr.registered_at) = months.month
           AND EXISTS (
             SELECT 1 FROM events e WHERE e.event_id = tr.event_id AND ${eventScope}
           )
         GROUP BY months.month
         ORDER BY months.month`,
        params
      ),
      pool.query(
        `SELECT COALESCE(NULLIF(tr.assigned_category, ''), 'Unassigned') AS category, COUNT(*)::int AS count
         FROM tournament_registrations tr
         JOIN events e ON e.event_id = tr.event_id
         WHERE ${eventScope}
         GROUP BY 1
         ORDER BY count DESC, category`,
        params
      ),
      pool.query(
        `SELECT COALESCE(NULLIF(u.gender, ''), 'Unspecified') AS gender, COUNT(DISTINCT tr.user_id)::int AS count
         FROM tournament_registrations tr
         JOIN users u ON u.user_id = tr.user_id
         JOIN events e ON e.event_id = tr.event_id
         WHERE ${eventScope}
         GROUP BY 1
         ORDER BY count DESC`,
        params
      ),
      pool.query(
        `SELECT e.title AS tournament, COUNT(tr.registration_id)::int AS count
         FROM events e
         LEFT JOIN tournament_registrations tr ON tr.event_id = e.event_id
         WHERE e.kind = 'TOURNAMENT' AND NOT e.is_archived AND ${eventScope}
         GROUP BY e.event_id
         ORDER BY count DESC, e.event_date DESC NULLS LAST
         LIMIT 12`,
        params
      ),
      pool.query(
        `SELECT t.team_name AS team, COUNT(tp.team_player_id)::int AS players
         FROM teams t
         LEFT JOIN team_players tp ON tp.team_id = t.team_id AND tp.is_active
         WHERE NOT $3::boolean OR EXISTS (
           SELECT 1 FROM tournament_teams tt
           JOIN events e ON e.event_id = tt.event_id
           WHERE tt.team_id = t.team_id AND ${eventScope}
         )
         GROUP BY t.team_id
         ORDER BY players DESC, t.team_name
         LIMIT 12`,
        [...params, scoped]
      ),
      pool.query(
        `SELECT m.status, COUNT(*)::int AS count
         FROM tournament_matches m
         JOIN events e ON e.event_id = m.event_id
         WHERE ${eventScope}
         GROUP BY m.status
         ORDER BY m.status`,
        params
      ),
      pool.query(
        `SELECT COALESCE(t.team_name, 'Unsold') AS team, COALESCE(SUM(l.sold_price), 0)::float AS spent
         FROM auction_lots l
         LEFT JOIN teams t ON t.team_id = l.team_id
         JOIN auctions a ON a.auction_id = l.auction_id
         LEFT JOIN events e ON e.event_id = a.event_id
         WHERE l.status = 'SOLD'
           AND (NOT $3::boolean OR (e.event_id IS NOT NULL AND ${eventScope}))
         GROUP BY t.team_name
         ORDER BY spent DESC
         LIMIT 12`,
        [...params, scoped]
      ),
      pool.query(
        `SELECT e.title AS tournament,
                COUNT(*) FILTER (WHERE m.status = 'COMPLETED')::int AS completed,
                COUNT(*) FILTER (WHERE m.result = 'TEAM1' OR m.result = 'TEAM2')::int AS decided
         FROM events e
         LEFT JOIN tournament_matches m ON m.event_id = e.event_id
         WHERE e.kind = 'TOURNAMENT' AND NOT e.is_archived AND ${eventScope}
         GROUP BY e.event_id
         ORDER BY completed DESC, e.title
         LIMIT 12`,
        params
      ),
    ]);

    const row = totals.rows[0];
    return {
      totals: {
        totalPlayers: row.total_players,
        verifiedPlayers: row.verified_players,
        registeredPlayers: row.registered_players,
        pendingApprovals: row.pending_approvals,
        approvedPlayers: row.approved_players,
        rejectedPlayers: row.rejected_players,
        activeSeasons: row.active_seasons,
        activeTournaments: row.active_tournaments,
        registeredTeams: row.registered_teams,
        upcomingMatches: row.upcoming_matches,
        liveMatches: row.live_matches,
        completedMatches: row.completed_matches,
        upcomingAuctions: row.upcoming_auctions,
        liveAuctions: row.live_auctions,
        pendingResultApprovals: row.pending_result_approvals,
        pendingTeamAllocations: row.pending_team_allocations,
      },
      registrationTrend: trend.rows,
      categoryRegistrations: categories.rows,
      genderParticipation: gender.rows,
      tournamentParticipation: tournaments.rows,
      teamDistribution: teams.rows,
      matchCompletion: matches.rows,
      auctionSpending: spending.rows,
      tournamentPerformance: performance.rows,
    };
  },

  listRegistrations: async (filters) => {
    if (Array.isArray(filters.organizationIds) && filters.organizationIds.length === 0) {
      return { rows: [], total: 0 };
    }
    const { where, params } = buildRegistrationWhere(filters);
    const sort = SORTS[filters.sort] || SORTS.registered_at;
    const dir = filters.dir === 'asc' ? 'ASC' : 'DESC';
    const count = await pool.query(
      `SELECT COUNT(*)::int AS total ${REGISTRATION_FROM} WHERE ${where}`,
      params
    );
    const limit = filters.limit;
    const offset = filters.offset;
    const rows = await pool.query(
      `SELECT ${REGISTRATION_COLUMNS} ${REGISTRATION_FROM}
       WHERE ${where}
       ORDER BY ${sort} ${dir}, tr.registration_id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return { rows: rows.rows, total: count.rows[0].total };
  },

  listRegistrationsForExport: async (filters) => {
    if (Array.isArray(filters.organizationIds) && filters.organizationIds.length === 0) return [];
    const { where, params } = buildRegistrationWhere(filters);
    const { rows } = await pool.query(
      `SELECT ${REGISTRATION_COLUMNS} ${REGISTRATION_FROM}
       WHERE ${where}
       ORDER BY tr.registered_at DESC
       LIMIT 5000`,
      params
    );
    return rows;
  },

  lockRegistration: async (client, registrationId) => {
    const { rows } = await client.query(
      `SELECT ${REGISTRATION_COLUMNS} ${REGISTRATION_FROM}
       WHERE tr.registration_id = $1
       FOR UPDATE OF tr`,
      [registrationId]
    );
    return rows[0] || null;
  },

  findRegistration: async (registrationId) => {
    const { rows } = await pool.query(
      `SELECT ${REGISTRATION_COLUMNS} ${REGISTRATION_FROM} WHERE tr.registration_id = $1`,
      [registrationId]
    );
    return rows[0] || null;
  },

  previousRegistrations: async (userId, registrationId) => {
    const { rows } = await pool.query(
      `SELECT tr.registration_id, tr.registration_number, tr.workflow_status, tr.assigned_category,
              tr.registered_at, e.title AS tournament_title
       FROM tournament_registrations tr
       JOIN events e ON e.event_id = tr.event_id
       WHERE tr.user_id = $1 AND tr.registration_id <> $2
       ORDER BY tr.registered_at DESC
       LIMIT 20`,
      [userId, registrationId]
    );
    return rows;
  },

  decisions: async (registrationId) => {
    const { rows } = await pool.query(
      `SELECT d.decision_id, d.previous_status, d.new_status, d.reason, d.internal_notes,
              d.eligibility_decision, d.created_at, d.actor_user_id, u.full_name AS actor_name
       FROM registration_decisions d
       LEFT JOIN users u ON u.user_id = d.actor_user_id
       WHERE d.registration_id = $1
       ORDER BY d.created_at DESC`,
      [registrationId]
    );
    return rows;
  },

  categoryConflict: async (client, { userId, seasonId, registrationId, category }) => {
    const { rows } = await client.query(
      `SELECT tr.registration_id, tr.assigned_category, e.title
       FROM tournament_registrations tr
       JOIN events e ON e.event_id = tr.event_id
       JOIN organizations o ON o.organization_id = e.organization_id
       WHERE tr.user_id = $1
         AND e.competition_season_id = $2
         AND o.is_official_kpl
         AND tr.registration_id <> $3
         AND tr.assigned_category IS NOT NULL
         AND tr.assigned_category <> $4
         AND tr.workflow_status NOT IN ('REJECTED', 'CANCELLED', 'WITHDRAWN')`,
      [userId, seasonId, registrationId, category]
    );
    return rows[0] || null;
  },

  applyDecision: async (client, registrationId, patch) => {
    const { rows } = await client.query(
      `UPDATE tournament_registrations SET
         status = COALESCE($2, status),
         workflow_status = COALESCE($3, workflow_status),
         payment_status = COALESCE($4, payment_status),
         payment_confirmed_at = CASE WHEN $5 THEN CURRENT_TIMESTAMP ELSE payment_confirmed_at END,
         payment_confirmed_by = CASE WHEN $5 THEN $6 ELSE payment_confirmed_by END,
         rejection_reason = CASE WHEN $7::boolean THEN $8 ELSE rejection_reason END,
         internal_notes = COALESCE($9, internal_notes),
         assigned_category = CASE WHEN $10::boolean THEN $11 ELSE assigned_category END,
         reviewer_id = CASE WHEN $12::boolean THEN $13 ELSE reviewer_id END,
         identity_status = COALESCE($14, identity_status),
         eligibility_status = COALESCE($15, eligibility_status),
         auction_eligibility = COALESCE($16, auction_eligibility)
       WHERE registration_id = $1
       RETURNING registration_id, workflow_status, status, auction_eligibility, assigned_category`,
      [
        registrationId,
        patch.status || null,
        patch.workflowStatus || null,
        patch.paymentStatus || null,
        Boolean(patch.confirmPayment),
        patch.actorUserId,
        patch.setReason === true,
        patch.reason || null,
        patch.internalNotes || null,
        patch.setCategory === true,
        patch.category || null,
        patch.setReviewer === true,
        patch.reviewerId || null,
        patch.identityStatus || null,
        patch.eligibilityStatus || null,
        patch.auctionEligibility || null,
      ]
    );
    return rows[0];
  },

  insertDecision: async (client, entry) => {
    await client.query(
      `INSERT INTO registration_decisions (
         registration_id, actor_user_id, previous_status, new_status, reason, internal_notes,
         eligibility_decision, request_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        entry.registrationId,
        entry.actorUserId,
        entry.previousStatus,
        entry.newStatus,
        entry.reason || null,
        entry.internalNotes || null,
        entry.eligibilityDecision || null,
        entry.requestId || null,
      ]
    );
  },

  insertAudit: async (client, entry) => {
    await client.query(
      `INSERT INTO audit_logs (
         user_id, organization_id, action, entity_type, entity_id, old_values, new_values,
         ip_address, user_agent, request_id, reason, result
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        entry.userId,
        entry.organizationId || null,
        entry.action,
        entry.entityType,
        entry.entityId || null,
        entry.oldValues ? JSON.stringify(entry.oldValues) : null,
        entry.newValues ? JSON.stringify(entry.newValues) : null,
        entry.ipAddress || null,
        entry.userAgent || null,
        entry.requestId || null,
        entry.reason || null,
        entry.result || 'SUCCESS',
      ]
    );
  },

  insertNotification: async (client, { userId, title, message }) => {
    await client.query(
      `INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, 'REGISTRATION')`,
      [userId, title, message]
    );
  },

  listOrganizations: async (organizationIds) => {
    const params = [];
    let where = 'TRUE';
    if (organizationIds) {
      params.push(organizationIds);
      where = `o.organization_id = ANY($1::int[])`;
    }
    const { rows } = await pool.query(
      `SELECT o.*, COALESCE(json_agg(json_build_object(
           'userId', u.user_id, 'name', u.full_name, 'email', u.email, 'memberRole', m.member_role
         )) FILTER (WHERE u.user_id IS NOT NULL), '[]') AS administrators
       FROM organizations o
       LEFT JOIN organization_members m ON m.organization_id = o.organization_id
       LEFT JOIN users u ON u.user_id = m.user_id
       WHERE ${where}
       GROUP BY o.organization_id
       ORDER BY o.is_official_kpl DESC, o.name`,
      params
    );
    return rows;
  },

  findOrganization: async (id) => {
    const { rows } = await pool.query('SELECT * FROM organizations WHERE organization_id = $1', [id]);
    return rows[0] || null;
  },

  insertOrganization: async (client, values) => {
    const { rows } = await client.query(
      `INSERT INTO organizations (
         name, slug, logo_url, contact_person, contact_email, contact_phone, address,
         country, state, city, status, is_official_kpl, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,FALSE,$12)
       RETURNING *`,
      values
    );
    return rows[0];
  },

  updateOrganization: async (client, id, values) => {
    const { rows } = await client.query(
      `UPDATE organizations SET
         name = $2, slug = $3, logo_url = $4, contact_person = $5, contact_email = $6,
         contact_phone = $7, address = $8, country = $9, state = $10, city = $11,
         status = $12, updated_at = CURRENT_TIMESTAMP
       WHERE organization_id = $1
       RETURNING *`,
      [id, ...values]
    );
    return rows[0] || null;
  },

  replaceAdministrators: async (client, organizationId, userIds) => {
    await client.query('DELETE FROM organization_members WHERE organization_id = $1', [organizationId]);
    for (const userId of userIds) {
      await client.query(
        `INSERT INTO organization_members (organization_id, user_id, member_role)
         VALUES ($1, $2, 'ADMIN')
         ON CONFLICT DO NOTHING`,
        [organizationId, userId]
      );
    }
  },

  listSeasons: async (organizationIds, organizationId) => {
    const params = [];
    const where = [orgFilter(organizationId, organizationIds, params, 's.organization_id')];
    if (Array.isArray(organizationIds) && organizationIds.length === 0) return [];
    const { rows } = await pool.query(
      `SELECT s.*, o.name AS organization_name, o.is_official_kpl
       FROM competition_seasons s
       JOIN organizations o ON o.organization_id = s.organization_id
       WHERE ${where.join(' AND ')}
       ORDER BY s.year DESC, s.name`,
      params
    );
    return rows;
  },

  findSeason: async (id) => {
    const { rows } = await pool.query(
      `SELECT s.*, o.name AS organization_name, o.is_official_kpl
       FROM competition_seasons s
       JOIN organizations o ON o.organization_id = s.organization_id
       WHERE s.competition_season_id = $1`,
      [id]
    );
    return rows[0] || null;
  },

  insertSeason: async (client, values) => {
    const { rows } = await client.query(
      `INSERT INTO competition_seasons (
         organization_id, name, year, registration_start, registration_end, age_cutoff_date,
         categories, eligibility, team_config, auction_config, cloned_from_id, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11,$12)
       RETURNING *`,
      values
    );
    return rows[0];
  },

  updateSeason: async (client, id, values) => {
    const { rows } = await client.query(
      `UPDATE competition_seasons SET
         name = $2, year = $3, registration_start = $4, registration_end = $5, age_cutoff_date = $6,
         categories = $7::jsonb, eligibility = $8::jsonb, team_config = $9::jsonb, auction_config = $10::jsonb,
         updated_at = CURRENT_TIMESTAMP
       WHERE competition_season_id = $1
       RETURNING *`,
      [id, ...values]
    );
    return rows[0];
  },

  setSeasonStatus: async (client, id, status) => {
    const { rows } = await client.query(
      `UPDATE competition_seasons SET status = $2, updated_at = CURRENT_TIMESTAMP
       WHERE competition_season_id = $1
       RETURNING *`,
      [id, status]
    );
    return rows[0];
  },

  activeSeason: async (client, organizationId, exceptId) => {
    const { rows } = await client.query(
      `SELECT competition_season_id, name FROM competition_seasons
       WHERE organization_id = $1 AND status = 'ACTIVE' AND competition_season_id <> $2`,
      [organizationId, exceptId || 0]
    );
    return rows[0] || null;
  },

  linkTournament: async (client, eventId, seasonId, organizationId) => {
    const { rows } = await client.query(
      `UPDATE events SET
         competition_season_id = $2,
         organization_id = COALESCE(organization_id, $3),
         updated_at = CURRENT_TIMESTAMP
       WHERE event_id = $1 AND kind = 'TOURNAMENT'
       RETURNING event_id, title, organization_id, competition_season_id`,
      [eventId, seasonId, organizationId]
    );
    return rows[0] || null;
  },

  findEvent: async (eventId) => {
    const { rows } = await pool.query(
      `SELECT event_id, title, kind, organization_id, competition_season_id
       FROM events WHERE event_id = $1`,
      [eventId]
    );
    return rows[0] || null;
  },

  context: async ({ organizationIds, userId }) => {
    const orgWhere = organizationIds ? 'WHERE o.organization_id = ANY($1::int[])' : '';
    const orgParams = organizationIds ? [organizationIds] : [];
    const organizations = await pool.query(
      `SELECT organization_id, name, slug, status, is_official_kpl FROM organizations o ${orgWhere}
       ORDER BY is_official_kpl DESC, name`,
      orgParams
    );
    const seasons = await repository.listSeasons(organizationIds, null);
    const eventParams = [];
    let eventWhere = `e.kind = 'TOURNAMENT'`;
    if (organizationIds) {
      eventParams.push(organizationIds);
      eventWhere += ` AND e.organization_id = ANY($1::int[])`;
    }
    const tournaments = await pool.query(
      `SELECT e.event_id, e.title, e.organization_id, e.competition_season_id, e.is_archived
       FROM events e WHERE ${eventWhere}
       ORDER BY e.event_date DESC NULLS LAST, e.event_id DESC
       LIMIT 200`,
      eventParams
    );
    const pendingParams = [];
    let pendingWhere = `tr.workflow_status IN ('SUBMITTED','PENDING_REVIEW','UNDER_REVIEW','INFO_REQUIRED')`;
    if (organizationIds) {
      pendingParams.push(organizationIds);
      pendingWhere += ` AND e.organization_id = ANY($1::int[])`;
    }
    const pending = await pool.query(
      `SELECT COUNT(*)::int AS count
       FROM tournament_registrations tr
       JOIN events e ON e.event_id = tr.event_id
       WHERE ${pendingWhere}`,
      pendingParams
    );
    const notifications = await pool.query(
      `SELECT notification_id, title, message, is_read, created_at
       FROM notifications WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 8`,
      [userId]
    );
    const unread = await pool.query(
      `SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND NOT is_read`,
      [userId]
    );
    return {
      organizations: organizations.rows,
      seasons,
      tournaments: tournaments.rows,
      pendingApprovals: pending.rows[0].count,
      notifications: notifications.rows,
      unreadNotifications: unread.rows[0].count,
    };
  },

  search: async ({ q, organizationId, organizationIds }) => {
    if (Array.isArray(organizationIds) && organizationIds.length === 0) {
      return { registrations: [], tournaments: [], teams: [], players: [] };
    }
    const like = `%${q}%`;
    const params = [like];
    const scope = orgFilter(organizationId, organizationIds, params);
    const registrations = await pool.query(
      `SELECT tr.registration_id, tr.registration_number, u.full_name, e.title AS tournament_title
       ${REGISTRATION_FROM}
       WHERE ${scope} AND (
         u.full_name ILIKE $1 OR tr.registration_number ILIKE $1 OR u.mobile ILIKE $1
       )
       ORDER BY tr.registered_at DESC
       LIMIT 8`,
      params
    );
    const tournaments = await pool.query(
      `SELECT e.event_id, e.title FROM events e
       WHERE e.kind = 'TOURNAMENT' AND e.title ILIKE $1 AND ${scope}
       ORDER BY e.event_date DESC NULLS LAST
       LIMIT 8`,
      params
    );
    const teams = await pool.query(
      `SELECT t.team_id, t.team_name
       FROM teams t
       WHERE t.team_name ILIKE $1
         AND (
           ($2::int IS NULL AND $3::int[] IS NULL)
           OR EXISTS (
             SELECT 1 FROM tournament_teams tt
             JOIN events e ON e.event_id = tt.event_id
             WHERE tt.team_id = t.team_id
               AND (e.organization_id = $2 OR e.organization_id = ANY($3::int[]))
           )
         )
       ORDER BY t.team_name
       LIMIT 8`,
      [like, organizationId || null, organizationIds || null]
    );
    const players = await pool.query(
      `SELECT u.user_id, u.full_name, u.mobile
       FROM users u
       WHERE (u.full_name ILIKE $1 OR u.mobile ILIKE $1 OR u.email ILIKE $1)
         AND EXISTS (
           SELECT 1 FROM tournament_registrations tr
           JOIN events e ON e.event_id = tr.event_id
           WHERE tr.user_id = u.user_id AND ${scope}
         )
       ORDER BY u.full_name
       LIMIT 8`,
      params
    );
    return {
      registrations: registrations.rows,
      tournaments: tournaments.rows,
      teams: teams.rows,
      players: players.rows,
    };
  },

  userIsActive: async (userId) => {
    const { rows } = await pool.query(
      'SELECT user_id FROM users WHERE user_id = $1 AND is_active',
      [userId]
    );
    return Boolean(rows[0]);
  },
};

module.exports = repository;
