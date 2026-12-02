-- Administration portal foundations: organizations, competition seasons,
-- and the player registration approval workflow.
-- Safe to run more than once. Does not rewrite completed season rows.

-- ===================== ORGANIZATIONS =====================

CREATE TABLE IF NOT EXISTS organizations (
    organization_id   SERIAL PRIMARY KEY,
    name              VARCHAR(200) NOT NULL,
    slug              VARCHAR(120) NOT NULL UNIQUE,
    logo_url          TEXT,
    contact_person    VARCHAR(200),
    contact_email     VARCHAR(200),
    contact_phone     VARCHAR(30),
    address           TEXT,
    country           VARCHAR(100),
    state             VARCHAR(100),
    city              VARCHAR(100),
    status            VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                      CHECK (status IN ('ACTIVE', 'SUSPENDED', 'ARCHIVED')),
    is_official_kpl   BOOLEAN NOT NULL DEFAULT FALSE,
    created_by        INT REFERENCES users(user_id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_organizations_official
    ON organizations (is_official_kpl) WHERE is_official_kpl;

CREATE TABLE IF NOT EXISTS organization_members (
    organization_id INT NOT NULL REFERENCES organizations(organization_id) ON DELETE CASCADE,
    user_id         INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    member_role     VARCHAR(30) NOT NULL DEFAULT 'ADMIN'
                    CHECK (member_role IN ('OWNER', 'ADMIN', 'STAFF')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (organization_id, user_id)
);

-- ===================== COMPETITION SEASONS =====================
-- Separate from the legacy seasons table, which is tied to the original
-- tournaments/matches model. Closing or cloning a competition season inserts
-- or updates only that season's status and configuration.

CREATE TABLE IF NOT EXISTS competition_seasons (
    competition_season_id SERIAL PRIMARY KEY,
    organization_id       INT NOT NULL REFERENCES organizations(organization_id) ON DELETE RESTRICT,
    name                  VARCHAR(150) NOT NULL,
    year                  INT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
    status                VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
                          CHECK (status IN ('DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED')),
    registration_start    DATE,
    registration_end      DATE,
    age_cutoff_date       DATE,
    categories            JSONB NOT NULL DEFAULT '[]',
    eligibility           JSONB NOT NULL DEFAULT '{}',
    team_config           JSONB NOT NULL DEFAULT '{}',
    auction_config        JSONB NOT NULL DEFAULT '{}',
    cloned_from_id        INT REFERENCES competition_seasons(competition_season_id) ON DELETE SET NULL,
    created_by            INT REFERENCES users(user_id) ON DELETE SET NULL,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (organization_id, year, name),
    CHECK (registration_end IS NULL OR registration_start IS NULL OR registration_end >= registration_start)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_one_active_competition_season
    ON competition_seasons (organization_id) WHERE status = 'ACTIVE';

ALTER TABLE events ADD COLUMN IF NOT EXISTS organization_id INT REFERENCES organizations(organization_id) ON DELETE RESTRICT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS competition_season_id INT REFERENCES competition_seasons(competition_season_id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_events_organization ON events (organization_id, kind, is_archived);
CREATE INDEX IF NOT EXISTS idx_events_competition_season ON events (competition_season_id);

INSERT INTO organizations (name, slug, contact_person, country, city, status, is_official_kpl)
VALUES ('Kansara Premier League', 'kpl', 'KPL Administration', 'India', 'Navsari', 'ACTIVE', TRUE)
ON CONFLICT (slug) DO NOTHING;

UPDATE organizations
SET is_official_kpl = TRUE
WHERE slug = 'kpl'
  AND NOT is_official_kpl
  AND NOT EXISTS (SELECT 1 FROM organizations WHERE is_official_kpl);

UPDATE events
SET organization_id = (SELECT organization_id FROM organizations WHERE slug = 'kpl')
WHERE organization_id IS NULL
  AND EXISTS (SELECT 1 FROM organizations WHERE slug = 'kpl');

CREATE OR REPLACE FUNCTION kpl_event_default_organization() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.organization_id IS NULL THEN
    SELECT organization_id INTO NEW.organization_id
    FROM organizations
    WHERE is_official_kpl
    ORDER BY organization_id
    LIMIT 1;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_events_default_organization ON events;
CREATE TRIGGER trg_events_default_organization
    BEFORE INSERT ON events
    FOR EACH ROW EXECUTE FUNCTION kpl_event_default_organization();

-- ===================== REGISTRATION WORKFLOW =====================

CREATE SEQUENCE IF NOT EXISTS registration_number_seq;

ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS registration_number VARCHAR(40);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS workflow_status VARCHAR(32);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS reviewer_id INT REFERENCES users(user_id) ON DELETE SET NULL;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS preferred_category VARCHAR(80);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS assigned_category VARCHAR(80);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS eligibility_status VARCHAR(30) NOT NULL DEFAULT 'NOT_REVIEWED';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS auction_eligibility VARCHAR(30) NOT NULL DEFAULT 'NOT_REVIEWED';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS identity_status VARCHAR(30) NOT NULL DEFAULT 'UNVERIFIED';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS internal_notes TEXT;

ALTER TABLE tournament_registrations DROP CONSTRAINT IF EXISTS chk_registration_workflow;
ALTER TABLE tournament_registrations ADD CONSTRAINT chk_registration_workflow CHECK (
  workflow_status IS NULL OR workflow_status IN (
    'DRAFT', 'SUBMITTED', 'PENDING_REVIEW', 'UNDER_REVIEW', 'INFO_REQUIRED',
    'APPROVED', 'REJECTED', 'WAITLISTED', 'WITHDRAWN', 'CANCELLED'
  )
);

ALTER TABLE tournament_registrations DROP CONSTRAINT IF EXISTS chk_registration_eligibility;
ALTER TABLE tournament_registrations ADD CONSTRAINT chk_registration_eligibility CHECK (
  eligibility_status IN ('NOT_REVIEWED', 'ELIGIBLE', 'INELIGIBLE')
);

ALTER TABLE tournament_registrations DROP CONSTRAINT IF EXISTS chk_registration_auction_eligibility;
ALTER TABLE tournament_registrations ADD CONSTRAINT chk_registration_auction_eligibility CHECK (
  auction_eligibility IN ('NOT_REVIEWED', 'APPROVED', 'REJECTED')
);

ALTER TABLE tournament_registrations DROP CONSTRAINT IF EXISTS chk_registration_identity;
ALTER TABLE tournament_registrations ADD CONSTRAINT chk_registration_identity CHECK (
  identity_status IN ('UNVERIFIED', 'VERIFIED', 'REJECTED')
);

UPDATE tournament_registrations
SET workflow_status = CASE status
  WHEN 'CONFIRMED' THEN 'APPROVED'
  WHEN 'REGISTERED' THEN 'APPROVED'
  WHEN 'REJECTED' THEN 'REJECTED'
  ELSE 'PENDING_REVIEW'
END
WHERE workflow_status IS NULL;

ALTER TABLE tournament_registrations ALTER COLUMN workflow_status SET DEFAULT 'PENDING_REVIEW';
ALTER TABLE tournament_registrations ALTER COLUMN workflow_status SET NOT NULL;

UPDATE tournament_registrations
SET registration_number = 'KPL-' || LPAD(registration_id::text, 6, '0')
WHERE registration_number IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_registration_number
    ON tournament_registrations (registration_number);

SELECT setval(
  'registration_number_seq',
  GREATEST((SELECT COALESCE(MAX(registration_id), 1) FROM tournament_registrations), 1)
);

CREATE OR REPLACE FUNCTION kpl_registration_defaults() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.registration_number IS NULL THEN
    NEW.registration_number := 'KPL-' || LPAD(nextval('registration_number_seq')::text, 6, '0');
  END IF;
  IF TG_OP = 'INSERT' AND NEW.workflow_status IS NULL THEN
    NEW.workflow_status := CASE NEW.status
      WHEN 'CONFIRMED' THEN 'APPROVED'
      WHEN 'REGISTERED' THEN 'APPROVED'
      WHEN 'REJECTED' THEN 'REJECTED'
      ELSE 'PENDING_REVIEW'
    END;
  END IF;
  IF TG_OP = 'UPDATE'
     AND NEW.status IS DISTINCT FROM OLD.status
     AND NEW.workflow_status IS NOT DISTINCT FROM OLD.workflow_status THEN
    IF NEW.status IN ('CONFIRMED', 'REGISTERED') THEN
      NEW.workflow_status := 'APPROVED';
    ELSIF NEW.status = 'REJECTED' THEN
      NEW.workflow_status := 'REJECTED';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_registration_defaults ON tournament_registrations;
CREATE TRIGGER trg_registration_defaults
    BEFORE INSERT OR UPDATE ON tournament_registrations
    FOR EACH ROW EXECUTE FUNCTION kpl_registration_defaults();

CREATE INDEX IF NOT EXISTS idx_registrations_workflow
    ON tournament_registrations (workflow_status, registered_at DESC);
CREATE INDEX IF NOT EXISTS idx_registrations_reviewer
    ON tournament_registrations (reviewer_id);

CREATE TABLE IF NOT EXISTS registration_decisions (
    decision_id           SERIAL PRIMARY KEY,
    registration_id       INT NOT NULL REFERENCES tournament_registrations(registration_id) ON DELETE RESTRICT,
    actor_user_id         INT REFERENCES users(user_id) ON DELETE RESTRICT,
    previous_status       VARCHAR(32),
    new_status            VARCHAR(32) NOT NULL,
    reason                TEXT,
    internal_notes        TEXT,
    eligibility_decision  VARCHAR(30),
    request_id            VARCHAR(64),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_registration_decisions_registration
    ON registration_decisions (registration_id, created_at);

CREATE OR REPLACE FUNCTION kpl_reject_registration_history_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Registration decision history is permanent and cannot be changed (%).', TG_OP;
END $$;

DROP TRIGGER IF EXISTS trg_registration_decisions_permanent ON registration_decisions;
CREATE TRIGGER trg_registration_decisions_permanent
    BEFORE UPDATE OR DELETE ON registration_decisions
    FOR EACH ROW EXECUTE FUNCTION kpl_reject_registration_history_change();

-- ===================== AUDIT HARDENING =====================

ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS organization_id INT;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS request_id VARCHAR(64);
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS reason TEXT;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS result VARCHAR(20);

DO $$
DECLARE
  constraint_name text;
BEGIN
  SELECT con.conname INTO constraint_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY (con.conkey)
  WHERE rel.relname = 'audit_logs' AND att.attname = 'user_id' AND con.contype = 'f'
  LIMIT 1;
  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE audit_logs DROP CONSTRAINT %I', constraint_name);
  END IF;
END $$;

ALTER TABLE audit_logs
  ADD CONSTRAINT audit_logs_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_audit_logs_request ON audit_logs (request_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_organization ON audit_logs (organization_id, created_at DESC);

CREATE OR REPLACE FUNCTION kpl_reject_audit_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Audit history is permanent and cannot be changed (%).', TG_OP;
END $$;

DROP TRIGGER IF EXISTS trg_audit_logs_permanent ON audit_logs;
CREATE TRIGGER trg_audit_logs_permanent
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION kpl_reject_audit_change();

DROP TRIGGER IF EXISTS trg_audit_logs_no_truncate ON audit_logs;
CREATE TRIGGER trg_audit_logs_no_truncate
    BEFORE TRUNCATE ON audit_logs
    FOR EACH STATEMENT EXECUTE FUNCTION kpl_reject_audit_change();

-- Result review is stored on the match so dashboard counts are queried, not hard-coded.
ALTER TABLE tournament_matches ADD COLUMN IF NOT EXISTS result_review_status VARCHAR(30) NOT NULL DEFAULT 'NOT_SUBMITTED';
ALTER TABLE tournament_matches DROP CONSTRAINT IF EXISTS chk_match_result_review;
ALTER TABLE tournament_matches ADD CONSTRAINT chk_match_result_review CHECK (
  result_review_status IN (
    'NOT_SUBMITTED', 'SUBMITTED', 'UNDER_REVIEW', 'CORRECTION_REQUESTED', 'APPROVED', 'PUBLISHED'
  )
);

-- ===================== PERMISSIONS =====================

INSERT INTO permissions (permission_code, permission_name, module, description) VALUES
('organizations:read', 'Read Organizations', 'organizations', 'View organizations in scope'),
('organizations:write', 'Write Organizations', 'organizations', 'Create and edit organizations'),
('registrations:read', 'Read Registrations', 'registrations', 'View player registrations'),
('registrations:approve', 'Approve Registrations', 'registrations', 'Decide player registration, eligibility, and auction eligibility')
ON CONFLICT (permission_code) DO NOTHING;

INSERT INTO roles (role_code, role_name, description) VALUES
('ORGANIZATION_ADMIN', 'Organization Admin', 'Administers one organization. This role is not a platform super administrator.')
ON CONFLICT (role_code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r
CROSS JOIN permissions p
WHERE r.role_code = 'SUPER_ADMIN'
  AND p.permission_code IN (
    'organizations:read', 'organizations:write', 'registrations:read', 'registrations:approve'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r
CROSS JOIN permissions p
WHERE r.role_code = 'ADMIN'
  AND p.permission_code IN (
    'organizations:read', 'organizations:write', 'registrations:read', 'registrations:approve'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r
CROSS JOIN permissions p
WHERE r.role_code = 'ORGANIZATION_ADMIN'
  AND p.permission_code IN (
    'admin:access', 'dashboard:read', 'organizations:read',
    'seasons:read', 'seasons:write',
    'tournaments:read', 'tournaments:write',
    'teams:read', 'teams:write',
    'players:read', 'players:write',
    'registrations:read', 'registrations:approve',
    'matches:read', 'notifications:read'
  )
ON CONFLICT DO NOTHING;
