# NetFlow

A workflow-automation & approval platform: design forms, wire them to visual approval
workflows, route requests to the right approvers, and track tasks, SLAs, escalations,
analytics, and audit trails — all scoped by role and department.

- **Frontend:** React 19 + Vite + Tailwind CSS v4 (`frontend/`)
- **Backend:** Node.js + Express 5 + MongoDB (`server/`)

## Quick start

```bash
# Backend
cd server && cp .env.example .env   # set MONGODB_URI, JWT_SECRET, ...
npm install && npm run seed && npm run dev

# Frontend (separate terminal)
cd frontend && cp .env.example .env # set VITE_API_URL=http://localhost:5000
npm install && npm run dev
```

## Documentation

See **[PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md)** for the complete feature guide,
architecture diagrams, RBAC model, API reference, data model, environment variables,
and the end-to-end workflow — written to be understood by developers and AI agents alike.
