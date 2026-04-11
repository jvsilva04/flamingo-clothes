# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Flamingo Clothes** is a full-stack e-commerce application for a clothing store. It has a public-facing shop (catalog + WhatsApp-based checkout) and a protected admin panel for managing products, customers, and orders.

## Development Commands

### Backend (Node.js/Express/TypeScript)
```bash
cd backend
npm install
npm run dev      # ts-node-dev with hot reload, runs on :3000
npm run build    # Compile TypeScript to dist/
npm start        # Run compiled production build
```

### Frontend (React/Vite/TypeScript)
```bash
cd frontend
npm install
npm run dev      # Vite dev server on :5173, proxies /api and /uploads to :3000
npm run build    # TypeScript check + Vite build to dist/
npm run preview  # Preview production build
```

### Full stack with Docker
```bash
docker-compose up --build   # Starts backend (:3000), frontend nginx (:80), PostgreSQL
```

There are no lint or test scripts configured — TypeScript compilation serves as static analysis.

## Architecture

### Stack
- **Frontend:** React 18 + TypeScript + Vite + React Router v6 + Tailwind CSS + Axios
- **Backend:** Node.js 20 + Express + TypeScript + Multer (uploads) + JWT auth + bcryptjs
- **Database:** PostgreSQL (via `pg` driver, no ORM)
- **Deployment:** Docker multi-stage builds + Nginx reverse proxy (EasyPanel)

### Key Patterns

**Two user-facing surfaces:**
1. **Public shop** — catalog browsing, client-side cart (CartContext), WhatsApp order flow
2. **Admin panel** — protected by JWT (AuthContext), full CRUD for products/customers/orders

**API layout:** All endpoints are under `/api/` mounted in `backend/src/server.ts`:
- `/api/auth` — login, me, change-password
- `/api/products` — full CRUD
- `/api/customers` — list, create
- `/api/orders` — list, create
- `/api/upload` — image/video upload via Multer

**Database initialization:** `backend/src/db/init.ts` runs on startup — creates all tables, seeds a default admin (`admin` / `flamingo123`), and populates 12 sample products if empty. Schema lives entirely in that file.

**Nginx (production):** `frontend/nginx.conf` uses `envsubst` to inject `BACKEND_HOST`/`BACKEND_PORT` at runtime, proxying `/api/` and `/uploads/` to the backend container.

**Vite dev proxy:** `frontend/vite.config.ts` proxies `/api` and `/uploads` to `localhost:3000`, so the dev frontend talks directly to a locally running backend.

### Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | backend | PostgreSQL connection string |
| `JWT_SECRET` | backend | Token signing secret |
| `BACKEND_HOST` | frontend container | Nginx proxy target host |
| `BACKEND_PORT` | frontend container | Nginx proxy target port (default 3000) |

### File Uploads

Uploaded files are served from `backend/uploads/` as static files under `/uploads/`. In production, this directory is shared between containers via a Docker volume.
