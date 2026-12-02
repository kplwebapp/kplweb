# KPL development roadmap

The Kansara Premier League platform is one system with several applications on the same API and PostgreSQL database.

| Application | Location | Local URL | Role |
|-------------|---------|-----------|------|
| Public website | `frontend/` | http://localhost:5173 | Public site and the existing tournament desk at `/admin` |
| Administration Portal | `admin/` | http://localhost:5174 | Organizer application. Mandatory. |
| Backend API | `backend/` | http://localhost:3001 | Authoritative API. Prefix `/api` |
| Mobile application | `mobile/` | Expo | Player and fan client |
| Auction portal | Planned | — | Bidder client, same auction ledger |
| Large-screen presentation | Planned | — | Read-only public display |

The API stays on port 3001 because the website, mobile client, Docker Compose file, and tests already call it. The Administration Portal uses port 5174 so it does not take the API port. Suggested ports 3000–4000 remain reserved for a later coordinated cutover.

The portal lives in `admin/`, beside `frontend/`, `backend/`, and `mobile/`. That matches the current workspace layout.

## Mandatory rule

Administration is built with each domain module. It is not a final-phase screen layered on after the mobile app. An organizer must be able to run a tournament from the Administration Portal without editing the database by hand.

The website tournament desk at `frontend/src/admin` remains available for auctions, fixtures, scoring, gallery, and sponsors until those screens move into `admin/`. New approval work belongs in the Administration Portal.

## What already existed

Reusable and kept:

- JWT admin login at `POST /api/auth/admin/login`, sessions, and RBAC (`authenticate`, `authorize`).
- Website admin for tournaments, teams, auctions, live auction operation, scoring, points, gallery, sponsors, and members.
- Registration payment confirm/reject on `PATCH /api/events/:id/registrations/:registrationId/confirm|reject`.
- Auction ledger, purses, bids, and SSE snapshots.
- Dashboard registration charts at `GET /api/dashboard/stats`.
- Audit table, notifications table, and PostgreSQL migrations.

## Delivered with the Administration Portal

- Organizations, with official KPL kept as the designated organization and other organizations isolated by membership.
- Competition seasons that can be created, activated, closed, archived, and cloned without rewriting a completed season.
- Registration workflow statuses, decision history, reasons, reviewer, identity, eligibility, and auction eligibility as separate decisions.
- Bulk actions that return a failure for each registration that does not pass.
- Dashboard counts and charts queried from PostgreSQL at `GET /api/v1/admin/dashboard`.
- Portal screens for dashboard, organizations, seasons, and registration approval.
- Player-facing registration status on the public registration page, including approval, rejection, wait list, and information requested.
- Tests in `backend/tests/adminPortal.test.js` against a `*_test` database.

Age is calculated from the season cutoff date. Category assignment stays with the organizer. The repository does not contain official numeric age bands, so those limits are entered on the season when the organizer defines them. A player is blocked from holding two categories in the same official KPL season.

## Build sequence

Each phase includes its administration screens, API checks, audit records, and tests. Later phases do not wait until the end of the project.

1. **Portal foundation — in progress.** Organizations, seasons, registration approval, dashboard counts, permissions, audit. This phase.
2. **Players.** Manual creation, Excel/CSV import with preview and duplicate review, one permanent player identity, guest players, profile claim, and merge that requires more than a matching name.
3. **Eligibility queues.** Main League, Gen Z, Veterans, Women's League queues; auction eligibility; team-allocation queues. Finalized allocation for a season is preserved.
4. **Teams.** Squad limits, roles, import, publish, and lock, for permanent teams and tournament teams. Team permissions stay inside the team.
5. **Auctions.** Move auction setup, player pools, purses, and the auctioneer control room into the portal, reusing `/api/auctions`. Physical, online, and hybrid bids share one ledger. Sale, reversal, and squad publication are tested here, together with the auction domain.
6. **Rules.** Versioned cricket rulesets, preview, conflict checks, simulator, and publish. Completed matches keep the ruleset they were played under.
7. **Fixtures and results.** Calendar, list, and bracket views; conflict detection; scorecard approval; standings and career statistics update from approved results only.
8. **Reports, permissions, and audit browser.** Excel, CSV, PDF, and print exports; scoped roles; maker-checker where configured; searchable audit logs.
9. **Live clients.** Auction portal and large-screen presentation on the same events the portal already publishes. Website and mobile refresh from persisted transactions and authorized realtime events.

## Acceptance path

An organizer can already:

1. Create an organization and a season.
2. Attach a tournament to that season.
3. Review, approve, reject, waitlist, or request information on registrations, including in bulk.
4. Record identity, eligibility, and auction eligibility separately.
5. Assign one official-season category.
6. Read dashboard counts from the database.
7. Export the current registration filter to CSV.

The remaining acceptance items — manual and imported players, live auction conduct, fixtures, result approval, points, awards, and archive — follow the phases above and land in this portal as those modules are built.
