# Kansara Premier League (KPL) — Monorepo

Enterprise-grade cricket tournament management platform.

## Structure

```
kplweb/
├── frontend/          # Public website + tournament desk (React + Vite) — port 5173
├── admin/             # Administration Portal (React + Vite) — port 5174
├── backend/           # REST API (Node + Express) — port 3001
├── mobile/            # Expo application
├── shared/            # Roles, permissions, API constants
├── database/          # PostgreSQL schema & seeds
├── uploads/           # Multer file storage
├── scripts/           # migrate.js, seed.js
├── docs/              # Architecture, API, roadmap, deployment guides
└── docker/            # Dockerfiles
```

## Quick Start

```bash
# Install all workspaces (single hoisted node_modules at repo root)
npm install

# Configure environment
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Start PostgreSQL, then migrate & seed
npm run db:migrate
npm run db:seed

# Run API + frontend
npm run dev

# Administration Portal (separate app)
npm run dev:admin
```

**URLs:**
- Public site: http://localhost:5173
- Tournament desk (existing website admin): http://localhost:5173/admin
- Administration Portal: http://localhost:5174
- API: http://localhost:3001

Apply migrations before using the portal (`npm run db:migrate`). The portal reads and writes the same PostgreSQL database as the website and API. Automated tests use a database whose name ends in `_test`, never the production database.

**Default admin:** `admin@kpl.local` / `Kpl@Admin2026`

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [API Reference](./docs/API.md)
- [Deployment](./docs/DEPLOYMENT.md)
- [Folder Structure](./docs/FOLDER_STRUCTURE.md)
- [Development roadmap](./docs/ROADMAP.md)

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, Vite, TypeScript, Bootstrap |
| Administration Portal | React 19, Vite, TypeScript, TanStack Query, TanStack Table, React Hook Form, Zod, Recharts |
| Tournament desk | React 19 embedded at `/admin` in the public website |
| Backend | Node.js, Express 5, JWT, Joi, Multer |
| Database | PostgreSQL 16 |
| Auth | JWT + RBAC |
