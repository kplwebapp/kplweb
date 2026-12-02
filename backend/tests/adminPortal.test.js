/**
 * Administration portal registration workflow.
 * Uses a disposable database whose name ends in "_test". Apply migrations first:
 *   DB_NAME=kpl_migration_test node scripts/migrate.js
 */
process.env.DB_NAME = process.env.TEST_DB_NAME || 'kpl_migration_test';
if (!process.env.DB_NAME.endsWith('_test')) {
  throw new Error(`Refusing to run admin tests against "${process.env.DB_NAME}". Use a *_test database.`);
}
process.env.LOG_LEVEL = 'error';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const env = require('../src/config/env');
const pool = require('../src/config/database');

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
let server;
let base;

const q = (sql, params) => pool.query(sql, params);

const api = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  return { status: res.status, body: json, text };
};

async function tokenFor(userId) {
  const sessionId = crypto.randomUUID();
  await q(
    `INSERT INTO login_sessions (session_id, user_id, refresh_token_hash, client_type, expires_at)
     VALUES ($1, $2, $3, 'admin', CURRENT_TIMESTAMP + INTERVAL '2 hours')`,
    [sessionId, userId, 'b'.repeat(64)]
  );
  return jwt.sign({ sub: userId, sid: sessionId }, env.jwt.secret, { expiresIn: '1h' });
}

async function createUser(label) {
  const { rows } = await q(
    `INSERT INTO users (first_name, last_name, full_name, email, password_hash, gender, dob, city, mobile, is_active)
     VALUES ('Test', $1, $2, $3, 'x', 'Male', '2000-01-15', 'Navsari', NULL, TRUE)
     RETURNING user_id`,
    [label, `Test ${label}`, `${label}.${run}@kpl.test`]
  );
  return rows[0].user_id;
}

async function ensureRole(code, permissions) {
  for (const codeName of permissions) {
    await q(
      `INSERT INTO permissions (permission_code, permission_name, module)
       VALUES ($1, $1, 'test') ON CONFLICT (permission_code) DO NOTHING`,
      [codeName]
    );
  }
  const { rows } = await q(
    `INSERT INTO roles (role_code, role_name) VALUES ($1, $1)
     ON CONFLICT (role_code) DO UPDATE SET role_name = EXCLUDED.role_name
     RETURNING role_id`,
    [code]
  );
  await q(
    `INSERT INTO role_permissions (role_id, permission_id)
     SELECT $1, permission_id FROM permissions WHERE permission_code = ANY($2::text[])
     ON CONFLICT DO NOTHING`,
    [rows[0].role_id, permissions]
  );
  return rows[0].role_id;
}

describe('admin registration workflow', () => {
  const ids = {};

  before(async () => {
    const tables = await q(`SELECT to_regclass('public.organizations') AS org, to_regclass('public.registration_decisions') AS decisions`);
    if (!tables.rows[0].org || !tables.rows[0].decisions) {
      throw new Error('Apply migration 021_admin_portal.sql to the test database before running admin tests.');
    }
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;

    const official = await q(`SELECT organization_id FROM organizations WHERE is_official_kpl ORDER BY organization_id LIMIT 1`);
    ids.officialOrg = official.rows[0].organization_id;
    const other = await q(
      `INSERT INTO organizations (name, slug, status, is_official_kpl)
       VALUES ($1, $2, 'ACTIVE', FALSE) RETURNING organization_id`,
      [`Independent ${run}`, `independent-${run}`]
    );
    ids.otherOrg = other.rows[0].organization_id;

    const season = await q(
      `INSERT INTO competition_seasons (organization_id, name, year, age_cutoff_date, categories, status)
       VALUES ($1, $2, 2026, '2026-01-01', $3::jsonb, 'DRAFT') RETURNING competition_season_id`,
      [ids.officialOrg, `Season ${run}`, JSON.stringify([{ name: 'Main League' }, { name: 'Gen Z League' }])]
    );
    ids.season = season.rows[0].competition_season_id;

    const event = async (orgId, slug) => {
      const { rows } = await q(
        `INSERT INTO events (title, slug, kind, organization_id, competition_season_id, event_date)
         VALUES ($1, $2, 'TOURNAMENT', $3, $4, CURRENT_DATE + 30) RETURNING event_id`,
        [`Event ${slug}`, `${slug}-${run}`, orgId, orgId === ids.officialOrg ? ids.season : null]
      );
      return rows[0].event_id;
    };
    ids.eventA = await event(ids.officialOrg, 'a');
    ids.eventB = await event(ids.officialOrg, 'b');
    ids.eventOther = await event(ids.otherOrg, 'other');

    const adminRole = await ensureRole('ADMIN', [
      'admin:access', 'dashboard:read', 'organizations:read', 'organizations:write',
      'seasons:read', 'seasons:write', 'registrations:read', 'registrations:approve',
    ]);
    const orgRole = await ensureRole('ORGANIZATION_ADMIN', [
      'admin:access', 'dashboard:read', 'organizations:read', 'registrations:read', 'registrations:approve', 'seasons:read',
    ]);
    const playerRole = await ensureRole('PLAYER', ['players:read']);

    ids.admin = await createUser('Admin');
    ids.orgAdmin = await createUser('OrgAdmin');
    ids.playerUser = await createUser('Player');
    ids.subject = await createUser('Subject');
    ids.subject2 = await createUser('SubjectTwo');
    await q('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2), ($3,$4), ($5,$6)', [
      ids.admin, adminRole, ids.orgAdmin, orgRole, ids.playerUser, playerRole,
    ]);
    await q(
      'INSERT INTO organization_members (organization_id, user_id, member_role) VALUES ($1,$2,\'ADMIN\')',
      [ids.otherOrg, ids.orgAdmin]
    );
    ids.adminToken = await tokenFor(ids.admin);
    ids.orgToken = await tokenFor(ids.orgAdmin);
    ids.playerToken = await tokenFor(ids.playerUser);

    const registration = async (eventId, userId, workflow = 'PENDING_REVIEW') => {
      const { rows } = await q(
        `INSERT INTO tournament_registrations (event_id, user_id, status, workflow_status, payment_required, payment_status)
         VALUES ($1, $2, 'PENDING_APPROVAL', $3, FALSE, 'NOT_REQUIRED')
         RETURNING registration_id`,
        [eventId, userId, workflow]
      );
      return rows[0].registration_id;
    };
    ids.regPending = await registration(ids.eventA, ids.subject);
    ids.regSecond = await registration(ids.eventB, ids.subject);
    ids.regRejected = await registration(ids.eventA, ids.subject2, 'REJECTED');
    await q(`UPDATE tournament_registrations SET status = 'REJECTED' WHERE registration_id = $1`, [ids.regRejected]);
    ids.regOther = await registration(ids.eventOther, ids.playerUser);
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('rejects an unauthenticated registration list', async () => {
    const res = await api('GET', '/v1/admin/registrations');
    assert.equal(res.status, 401);
  });

  it('rejects a player without registration permission', async () => {
    const res = await api('GET', '/v1/admin/registrations', { token: ids.playerToken });
    assert.equal(res.status, 403);
  });

  it('blocks an organization admin from another organization', async () => {
    const res = await api('GET', `/v1/admin/registrations?organizationId=${ids.officialOrg}`, { token: ids.orgToken });
    assert.equal(res.status, 403);
  });

  it('approves a registration without granting auction eligibility', async () => {
    const res = await api('POST', `/v1/admin/registrations/${ids.regPending}/decision`, {
      token: ids.adminToken,
      body: { action: 'approve' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.workflow_status, 'APPROVED');
    assert.equal(res.body.data.status, 'CONFIRMED');
    assert.equal(res.body.data.auction_eligibility, 'NOT_REVIEWED');
    assert.equal(res.body.data.assigned_category, null);
    const decision = await q('SELECT new_status, actor_user_id FROM registration_decisions WHERE registration_id = $1', [ids.regPending]);
    assert.equal(decision.rows[0].new_status, 'APPROVED');
    assert.equal(decision.rows[0].actor_user_id, ids.admin);
    const note = await q(`SELECT title FROM notifications WHERE user_id = $1 ORDER BY notification_id DESC LIMIT 1`, [ids.subject]);
    assert.match(note.rows[0].title, /Approved/);
  });

  it('requires a reason to reject', async () => {
    const res = await api('POST', `/v1/admin/registrations/${ids.regSecond}/decision`, {
      token: ids.adminToken,
      body: { action: 'reject' },
    });
    assert.equal(res.status, 400);
  });

  it('reports each bulk failure instead of skipping it', async () => {
    const res = await api('POST', '/v1/admin/registrations/bulk', {
      token: ids.adminToken,
      body: { action: 'approve', registrationIds: [ids.regSecond, ids.regRejected] },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.succeeded.length, 1);
    assert.equal(res.body.data.succeeded[0].registrationId, ids.regSecond);
    assert.equal(res.body.data.failed.length, 1);
    assert.equal(res.body.data.failed[0].registrationId, ids.regRejected);
    assert.match(res.body.data.failed[0].message, /override/i);
  });

  it('keeps a player in one category for an official KPL season', async () => {
    const first = await api('POST', `/v1/admin/registrations/${ids.regPending}/decision`, {
      token: ids.adminToken,
      body: { action: 'assign_category', category: 'Main League' },
    });
    assert.equal(first.status, 200, first.body?.message);
    assert.equal(first.body.data.assigned_category, 'Main League');
    const second = await api('POST', `/v1/admin/registrations/${ids.regSecond}/decision`, {
      token: ids.adminToken,
      body: { action: 'assign_category', category: 'Gen Z League' },
    });
    assert.equal(second.status, 400);
    assert.match(second.body.message, /already assigned/i);
  });

  it('serves dashboard counts from the database', async () => {
    const res = await api('GET', `/v1/admin/dashboard?organizationId=${ids.officialOrg}`, { token: ids.adminToken });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.totals.approvedPlayers >= 1);
    assert.equal(typeof res.body.data.totals.pendingApprovals, 'number');
    assert.ok(Array.isArray(res.body.data.registrationTrend));
  });
});
