# NetFlow — Project Overview & Feature Guide

> A complete, self-contained reference to NetFlow's features, architecture, data model,
> and end-to-end workflows. Written so that any developer **or AI agent** can understand
> the system without reading the whole codebase first.

---

## 1. What NetFlow Is

**NetFlow** is a **workflow-automation & approval platform** (a SaaS-style internal tool).
Teams design **forms**, wire them to visual **approval workflows**, and let employees
**submit requests** that are automatically routed to the right **approvers**. It tracks
**tasks**, **SLAs**, **escalations**, **notifications**, **analytics**, and a full
**audit trail** — all gated by **role-based access control (RBAC)** and scoped by
**department**.

- **Frontend:** React 19 + Vite + Tailwind CSS v4 (SPA). Package name: `workflow`.
- **Backend:** Node.js + Express 5 + MongoDB (Mongoose). Package name: `flowsphere-server`.
- **Auth:** stateless JWT (Bearer token).
- **Repo layout:** `frontend/` (SPA) and `server/` (API) as sibling folders.

```
NetFlow-main/
├── frontend/        # React SPA (Vite)
│   └── src/
│       ├── pages/         # route screens
│       ├── components/     # AppShell, widgets + ui/ kit
│       ├── lib/            # client-side stores (forms, workflows, tasks, ...)
│       ├── utils/          # api, auth, permissions, adapters
│       └── config/         # rbac.js, navigation.js
└── server/          # Express API
    ├── models/            # Mongoose schemas
    ├── routes/            # REST endpoints
    ├── middleware/        # protect, roleGuard, errorHandler
    ├── utils/             # workflowEngine, notifications, email, llm, pdf
    ├── jobs/              # escalationCron
    └── seeds/             # seed + migration scripts
```

### System architecture (at a glance)

```mermaid
flowchart LR
    subgraph Client["React SPA (frontend/)"]
        UI["Pages + UI kit"]
        Stores["Stores (useSyncExternalStore):\nforms / workflows / tasks / notifications"]
        Auth["auth.js + api.js\n(JWT in localStorage)"]
        UI --> Stores --> Auth
    end

    subgraph API["Express API (server/)"]
        MW["Middleware:\nhelmet - cors - protect - roleGuard"]
        Routes["Routes: /api/auth /api/forms\n/api/workflows /api/tasks ..."]
        Engine["workflowEngine.js\n(state machine)"]
        Cron["escalationCron\n(hourly, node-cron)"]
        MW --> Routes --> Engine
    end

    DB[("MongoDB\n(Mongoose models)")]
    LLM["LLM provider\n(NVIDIA / Gemini) - optional"]
    Mail["SMTP / Mailtrap - optional"]

    Auth -- "HTTPS + Bearer JWT" --> MW
    Routes --> DB
    Engine --> DB
    Cron --> DB
    Routes -. "AI draft / assistant / routing" .-> LLM
    Engine -. "assignment / approval emails" .-> Mail
    Cron -. "escalation emails" .-> Mail
```

---

## 2. Tech Stack (exact)

### Frontend (`frontend/package.json`)
- `react` / `react-dom` `^19.2.6`, `react-router-dom` `^7.15.1`
- `vite` `^8` + `@vitejs/plugin-react`, `tailwindcss` `^4.3.0` + `@tailwindcss/vite`
- `framer-motion` `^12` (animations, animated counters, draggable assistant)
- `lucide-react` (icons), `jspdf` + `jspdf-autotable` + `xlsx` (exports)
- **Scripts:** `dev` (vite), `build` (vite build), `lint` (eslint), `preview`

### Backend (`server/package.json`)
- `express` `^5`, `mongoose` `^9`, `jsonwebtoken`, `bcryptjs`, `multer` (uploads)
- `node-cron` (escalation job), `cors`, `helmet`, `morgan`, `express-validator`
- `nodemailer` (email), `pdfkit` (signed approval PDFs)
- Dev: `nodemon`, `mongodb-memory-server` (optional in-memory DB)
- **Scripts:** `start` (`node server.js`), `dev` (`nodemon`), plus seed scripts (see §11)

---

## 3. Roles, Tiers & Permissions (RBAC)

RBAC is the **single source of truth** for what each user sees and can do. It is defined
on the frontend in `frontend/src/config/rbac.js` and mirrored on the backend via
`roleGuard` middleware. **UI checks shape the experience; backend guards enforce it.**

### 3.1 Access Tiers
Every backend role maps to one of three tiers:

| Tier | Meaning |
|------|---------|
| `admin` | Full platform control (users, roles, settings, audit, all data) |
| `manager` | Team/department builders + approvers with analytics |
| `employee` | Personal workspace only (own tasks, requests, profile) |

### 3.2 Role → Tier mapping
- **ADMIN:** `Admin`
- **MANAGER:** `CEO`, `Manager`, `HR`, `VP`
- **EMPLOYEE:** `Employee`, `Viewer`, `Receiving Staff`, `Warehouse Manager`, `Accounts Officer`, `Brand Rep`, `Finance Approver`
- `Viewer` is read-only: the employee permission set **minus** `forms:submit`.

> There is **no separate "Super Admin" or "Department Manager" role**. Super Admin was
> merged into `Admin` (see `seeds/mergeSuperAdmin.js`). A "department manager" is simply
> a **Manager-tier** user scoped to their `user.department` (see §4).

### 3.3 Permission catalog (`PERMISSIONS`)
| Key | Value | Tier that gets it |
|-----|-------|-------------------|
| VIEW_DASHBOARD | `dashboard:view` | all |
| VIEW_TASKS | `tasks:view` | all |
| VIEW_FORMS | `forms:view` | all |
| SUBMIT_FORMS | `forms:submit` | employee+ (not Viewer) |
| VIEW_NOTIFICATIONS | `notifications:view` | all |
| VIEW_PROFILE | `profile:view` | all |
| APPROVE_TASKS | `tasks:approve` | manager+ |
| CREATE_FORMS | `forms:create` | manager+ |
| VIEW_FORM_RESPONSES | `forms:responses` | manager+ |
| VIEW_WORKFLOWS | `workflows:view` | manager+ |
| CREATE_WORKFLOWS | `workflows:create` | manager+ |
| VIEW_ANALYTICS | `analytics:view` | manager+ |
| VIEW_REPORTS | `reports:view` | manager+ |
| VIEW_APPROVAL_ROUTING | `routing:view` | manager+ |
| EDIT_FORMS | `forms:edit` | admin |
| EDIT_WORKFLOWS | `workflows:edit` | manager+ (matches backend PUT) |
| MANAGE_USERS | `users:manage` | admin |
| MANAGE_ROLES | `roles:manage` | admin |
| MANAGE_SETTINGS | `settings:manage` | admin |
| VIEW_AUDIT_LOGS | `audit:view` | admin |

### 3.4 Helper APIs
- `hasPermission(user, PERMISSIONS.X)` / `hasAnyPermission(user, [...])`
- `isAdmin(user)`, `isManager(user)`, `isEmployee(user)`
- `usePermissions()` React hook → `{ tier, tierLabel, permissions, can }`
- Department scoping (`frontend/src/utils/permissions.js`):
  - `scopedDepartment(user)` → the Manager's own department, or `null` for Admin (see all) / Employee.
  - `canActOnDepartment(user, dept)` → Admin: any; Manager: only their own; else: no.

---

## 4. Department Scoping

Users have a required `department` (enum: **HR, Finance, IT, Operations, Sales, Legal**).
Workflows and Forms carry an optional `department` (surfaced in the UI as `category`).

**Rules (currently enforced client-side; backend enforcement is a planned phase):**
- **Admin** — sees and manages **all** departments; keeps the "All categories" filter.
- **Manager** — hard-scoped to their **own** department:
  - Workflows/Forms lists, counts, status tabs, and summary lines reflect only their department.
  - The category filter dropdown is **hidden** (they can't browse other departments).
  - Cross-department action buttons (Edit/Delete/Share/status toggle) are disabled.
- **Employee** — sees only their own requests/tasks (no department-wide browsing).

> **Data note:** run `node seeds/backfillDepartments.js` once to normalize/backfill
> `department` on existing Form/Workflow records (maps `Warehouse→Operations`,
> `Accounts→Finance`, backfills nulls from the creator's department). Without it,
> legacy records default to `General` and won't match any manager's department.

---

## 5. Authentication Flow

### Backend (`server/routes/auth.js`)
| Endpoint | Auth | Returns |
|----------|------|---------|
| `POST /api/auth/register` | none | `{ token, user }` (first-ever user becomes Admin) |
| `POST /api/auth/login` | none | `{ token, user }` (updates `lastLogin`) |
| `GET /api/auth/me` | Bearer | `{ user }` (role populated) |
| `POST /api/auth/logout` | Bearer | `{ message }` (stateless; client drops token) |

- JWT: `jwt.sign({ id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN || '7d' })`.
- `middleware/auth.js` `protect`: verifies `Authorization: Bearer <token>`, loads the
  user + role, and rejects inactive accounts. No refresh token; no server session.

### Frontend (`frontend/src/utils/auth.js` + `api.js`)
- localStorage keys: **`flowsphere_token`** (JWT), **`flowsphere_user`** (user JSON).
- `authStore.login/register/logout/refresh`; `useUser()` hook exposes the current user.
- `api.js` injects the Bearer token on every request and, on a `401` (except invalid
  credentials), clears the token and redirects to `/login`.
- Cross-tab sync via `storage` events (logging out in one tab logs out the others).
- On boot, if a token exists, `App.jsx` calls `authStore.refresh()` (`GET /api/auth/me`)
  before rendering routes.

---

## 6. Frontend Routes (`frontend/src/App.jsx`)

Routes are lazy-loaded and wrapped in a `Protected` guard that checks a permission;
users lacking it are redirected to `/dashboard`. `PublicOnly` guards the login page.

| Path | Screen | Permission |
|------|--------|------------|
| `/` | → `/dashboard` | — |
| `/login` | Login | public-only |
| `/f/:token` | PublicForm | public (no auth) |
| `/dashboard` | Dashboard | `dashboard:view` |
| `/tasks` | TaskInbox | `tasks:view` |
| `/tasks/:id` | TaskDetail | `tasks:view` |
| `/forms` | Forms | `forms:view` |
| `/forms/new` | NewForm | `forms:create` |
| `/forms/:id/fill` | FillForm | `forms:view` |
| `/forms/:id/responses` | FormResponses | `forms:responses` |
| `/forms/:id/edit` | NewForm | `forms:edit` |
| `/workflows` | Workflows | `workflows:view` |
| `/workflows/new` | NewWorkflow | `workflows:create` |
| `/workflows/:id/edit` | NewWorkflow | `workflows:edit` |
| `/analytics` | Analytics | `analytics:view` |
| `/approval-routing` | ApprovalRouting | `routing:view` |
| `/audit-log` | AuditLog | `audit:view` |
| `/notifications` | Notifications | `notifications:view` |
| `/profile` | Profile | `profile:view` |
| `/admin` | AdminPanel (User Management) | `users:manage` |
| `/roles` | RolesPermissions *(placeholder)* | `roles:manage` |
| `/teams` | TeamsDepartments *(placeholder)* | `users:manage` |
| `/help` | HelpSupport | `profile:view` |
| `*` | → `/login` | — |

### Sidebar navigation (`frontend/src/config/navigation.js`)
Four collapsible groups, filtered by permission per user:
1. **Dashboard** (navigable parent) → My Tasks, Notifications, Forms
2. **Workflow Management** → Workflows, Approval Routing, Analytics
3. **Administration** → Users, Roles & Permissions, Teams / Departments, Audit Logs
4. **Account** → Profile Settings, Help & Support

---

## 7. Core Features (by area)

### 7.1 Dashboard (`pages/Dashboard.jsx`)
Role-aware. **Builders/Admins** see org-wide KPIs (Total Requests, Completed, In Progress,
Pending, Overdue, Avg Completion Time), a workflow-performance chart, process route,
top workflows, status donut, recent activity, upcoming deadlines. **Employees** see a
personal view (their requests, approvals, request summary, needs-attention, mini stats).
KPI numbers animate (framer-motion), with sparklines and trend deltas.

### 7.2 Forms
- **Builder** (`NewForm.jsx`): drag-and-drop field builder; field types include text,
  textarea, select, file upload, signature, grid/table, etc. (`components/FormFields.jsx`).
  Optional AI draft (generate fields from a description) when an LLM is configured.
- **Catalogue** (`Forms.jsx`): list/search/filter, publish/unpublish, share via public
  link, view responses, department-scoped for managers, paginated (10/page).
- **Fill** (`FillForm.jsx`): employees complete & submit a published form.
- **Public** (`PublicForm.jsx` at `/f/:token`): unauthenticated submission via share link.
- **Responses** (`FormResponses.jsx`): builder-only submission viewer + CSV export.

### 7.3 Workflows
- **Builder** (`NewWorkflow.jsx` + `WorkflowCanvas/`): infinite visual canvas; drag node
  types from a palette, connect them, configure each node, set access/trigger/SLA options;
  save as draft or publish; rename; unsaved-changes warning; fullscreen editing.
- **Node types:** `start`, `approval`, `condition`, `notification`, `timer`, `assignment`,
  `document`, `submit`, `review`, `api`, `end`.
- **Catalogue** (`Workflows.jsx`): list/search/filter by status (All/Active/Drafts/Paused)
  and category; publish/pause/delete; department-scoped for managers; paginated.

### 7.4 Tasks & Approvals (`TaskInbox.jsx`, `TaskDetail.jsx`)
- Inbox with two scopes: **assigned to me** (approvals) and **my requests** (submitted).
- Actions: **Approve**, **Reject**, **Request changes**, plus **submit** (submit-node)
  and **review** (forward / request changes) actions. Optional comment/signature per step.
- Each task shows the full approval chain and current step.

### 7.5 Approval Routing (`ApprovalRouting.jsx`)
- Delegation-of-Authority (DoA) matrix + a **preview** that infers the approver chain for
  a given submitter using DoA rules + the org chart (`utils/approverInference.js`).

### 7.6 Analytics (`Analytics.jsx`)
- KPI tiles (Avg Completion Time, Approval Rate, SLA Breaches) with sparklines + trends.
- Charts: completion-time by month, approval-outcome donut, approval-rate by department,
  SLA-breach trend. Date-range selector; **Export** to CSV / Excel (`xlsx`) / PDF (`jspdf`).

### 7.7 Notifications (`Notifications.jsx`, `NotificationsBell.jsx`)
- In-app notifications (approval/rejection/escalation/assignment/reminder), polled every
  30s; header bell dropdown + full inbox; type-driven icon/color; mark one / all read.

### 7.8 User Management (`AdminPanel.jsx`, admin-only)
- Invite users (sets role, department, initial password, manager, HR partner), edit,
  assign role, deactivate/reactivate, permanently delete, view details modal. Paginated.

### 7.9 Profile & Settings (`Profile.jsx`)
- Self-service edit (name, designation, phone, avatar); collapsible sections for personal
  info, out-of-office (with delegate), reporting manager, HR partner, direct reports.

### 7.10 Audit Log (`AuditLog.jsx`, admin/manager)
- Paginated, filterable trail of key platform actions.

### 7.11 AI Assistant (`AssistantWidget.jsx`)
- Floating, **draggable** help bubble. Screen-aware guidance + answers about the user's
  own requests. Uses the configured LLM when available, else an offline knowledge base.
  Voice input via the Web Speech API. Openable from anywhere via a `netflow:assistant-open`
  window event (e.g. the Help page's "Live chat" button).

### 7.12 Help & Support (`HelpSupport.jsx`)
- Searchable FAQ accordion, a support-ticket form (mocked submission → `TCK-XXXXXX`,
  status list), and a contact panel (email/phone/hours + live-chat button).

### 7.13 Theme
- Light/dark mode via `lib/themeStore.js` (persisted, class-based). Dark navy sidebar,
  brand-purple (`#6d5df6`) active states, soft shadows, rounded cards.

---

## 8. Backend API Reference

Base prefix `/api`. All non-public routes require `Authorization: Bearer <JWT>`.
Responses are normalized as `{ success, ... }` or `{ success: false, error, code }`.

| Prefix | File | Highlights |
|--------|------|-----------|
| `/api/auth` | `auth.js` | register, login, me, logout |
| `/api/users` | `users.js` | list, me/profile, me (update), me/out-of-office, CRUD, assign-role |
| `/api/roles` | `roles.js` | GET role catalogue |
| `/api/forms` | `forms.js` | CRUD, publish/archive, public toggle, responses, **submit** (triggers workflow), AI draft |
| `/api/uploads` | `uploads.js` | authenticated multipart upload |
| `/api/public` | `public.js` | public form fetch/submit/upload by token (no auth) |
| `/api/workflows` | `workflows.js` | CRUD, publish/pause, execute, executions, cancel |
| `/api/tasks` | `tasks.js` | my-tasks, detail, approve/reject/submit/review/request-changes |
| `/api/notifications` | `notifications.js` | list, mark-all-read, mark one read |
| `/api/audit-logs` | `auditLogs.js` | paginated audit query (manager+) |
| `/api/analytics` | `analytics.js` | summary, completion-time, sla-breaches, approval-rate, activity, department-kpis |
| `/api/approval-routing` | `approvalRouting.js` | status, infer chain, list/upsert DoA |
| `/api/assistant` | `assistant.js` | status, ask (role-scoped AI Q&A) |
| `GET /api/health` | — | health check |
| `/uploads/*` | static | uploaded files (cross-origin allowed) |

**Middleware order:** `helmet` → `cors` (origins from `CLIENT_URL`) → `morgan` →
`express.json({ limit: '2mb' })` → routes → 404 JSON → `errorHandler`.

---

## 9. Data Model (Mongoose, `server/models/`)

| Model | Purpose / key fields |
|-------|----------------------|
| **User** | `name`, `email` (unique), `password` (bcrypt), `role`→Role, `department` (enum), `isActive`, `isProtected`, `avatar/phone/designation/employeeId`, `managerId`, `hrId`, `lastLogin`, `outOfOffice{enabled,from,until,note,delegateId}` |
| **Role** | `name` (enum, 12 roles), `description`, `permissions[]` |
| **Form** | `title`, `fields[]`, `status` (draft/published/archived), `createdBy`, `department`, `public{enabled,token}`, `version` |
| **FormResponse** | `formId`, `submittedBy`/`submittedByExternal`, `source`, `formData`, `status`, `attachments[]` |
| **Workflow** | `title`, `nodes[]`, `edges[]`, `status` (draft/published/paused/archived), `linkedFormId`, `access{...}`, `triggerOn`, `department`, `createdBy`, `version` |
| **WorkflowExecution** | `workflowId`, `formResponseId`, `status` (running/completed/failed/paused/cancelled), `currentNodeId`, `executionLog[]`, `variables` |
| **Task** | `workflowExecutionId`, `assignedTo`, `submittedBy`, `title`, `actionType` (approval/submit/review), `status` (pending/approved/rejected/escalated/completed/cancelled), `dueDate`, `approvalHistory[]`, `escalationLevel`, `isEscalated`, `requireSignature`, `attachments[]` |
| **Notification** | `userId`, `title`, `message`, `type`, `isRead`, `taskId` |
| **AuditLog** | `action`, `performedBy`, `targetEntity`, `department`, `detail`, `metadata` |
| **DelegationOfAuthority** | `name`, `department`, `category`, `min/maxAmount`, `approverChain[]{order,role,slaHours}`, `priority`, `isActive` |

---

## 10. End-to-End Workflow (the core loop)

```
Form submission ──► FormResponse ──► triggerWorkflow() ──► WorkflowExecution
       │                                                        │
       │                                          walk nodes from `start`
       │                                                        │
       ▼                                                        ▼
 approval/submit/review node ──► resolveAssignee() ──► create Task (dueDate = now + SLA)
                                                             │
                          in-app notification + optional email to assignee
                                                             │
              approver acts (approve / reject / submit / review / request-changes)
                                                             │
                                          advanceWorkflow(task, outcome)
                                                             │
                        next node processed ... ──► `end` node ──► execution `completed`
                                                          (optional signed PDF)
```

### Sequence: submit → route → approve → escalate

```mermaid
sequenceDiagram
    actor Emp as Employee
    participant API as Forms API
    participant Eng as workflowEngine
    participant DB as MongoDB
    actor Appr as Approver
    participant Cron as escalationCron

    Emp->>API: POST /api/forms/:id/submit
    API->>DB: create FormResponse
    API->>Eng: triggerWorkflow(workflow, response, user)
    Eng->>DB: create WorkflowExecution (running)
    Eng->>Eng: walk nodes from `start`
    Eng->>DB: create Task (approval, dueDate = now + SLA)
    Eng-->>Appr: notification (+ optional email)
    Note over Eng,DB: execution pauses at the task

    Appr->>API: POST /api/tasks/:id/approve (or reject / request-changes)
    API->>Eng: advanceWorkflow(task, outcome)
    Eng->>DB: log outcome, merge variables, process next node
    alt reached `end`
        Eng->>DB: execution completed (optional signed PDF)
    else more approval steps
        Eng->>DB: create next Task -> pause again
    end

    Note over Cron: runs hourly (UTC)
    Cron->>DB: find pending tasks past dueDate, not escalated
    Cron->>DB: mark escalated, escalationLevel++
    Cron-->>Appr: escalation notification + email + audit log
```

**Step-by-step:**
1. A user submits a published form (`POST /api/forms/:id/submit`) → a `FormResponse` is created.
2. If a **published** workflow is linked (`linkedFormId`) and `triggerOn` isn't manual,
   `triggerWorkflow()` (in `server/utils/workflowEngine.js`) creates a `WorkflowExecution`
   and walks the node graph from `start`.
3. **Approval / submit / review** nodes resolve an assignee and create a **Task** with a
   `dueDate` (from the node/DoA SLA hours, default 48h), then **pause** the execution.
   `resolveAssignee` priority: pinned approver → dynamic routing (LLM/DoA/dynamic) →
   semantic tokens (`direct_manager`, `hr_partner`, `ceo`, `<dept>_manager`) → role lookup
   (department-scoped) → out-of-office delegate redirect.
4. The assignee gets an in-app notification (+ optional email). They **approve / reject /
   request changes** (or complete a submit/review task) from `TaskInbox`/`TaskDetail`.
5. `advanceWorkflow()` records the outcome, merges the task's data/attachments into the
   execution variables, and processes the **next** node. Rejection typically fails the
   execution (unless the next node is a `condition` branch). `condition` nodes branch on a
   field value; `notification` nodes notify and continue; `end` completes the execution and
   can generate a signed approval **PDF**.
6. **SLA escalation:** `jobs/escalationCron.js` runs **hourly (UTC)**, finds pending tasks
   past `dueDate` that aren't yet escalated, atomically marks them `escalated`, bumps
   `escalationLevel`, and notifies the escalation target (department Manager at level 0,
   else Admin) via notification + email + audit log. The workflow's `notifyOnSlaBreach`
   setting (`Always` / `After first breach` / `Never`) controls an extra admin alert.

---

## 11. Local Setup & Seeding

### Prerequisites
- Node.js (LTS), a MongoDB connection string (Atlas or local), or set `USE_MEMORY_DB=true`
  in dev to use an in-memory MongoDB.

### Run
```bash
# 1) Backend
cd server
cp .env.example .env        # fill MONGODB_URI, JWT_SECRET, etc.
npm install
npm run seed                # create the 12 roles (idempotent)
npm run dev                 # starts API on PORT (default 5000)

# 2) Frontend (separate terminal)
cd frontend
cp .env.example .env        # set VITE_API_URL=http://localhost:5000
npm install
npm run dev                 # Vite dev server (default http://localhost:5173)
```

In non-production, the backend bootstraps roles + a default admin on startup
(`config/bootstrapDev.js`) using `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.

### Seed scripts (`server/seeds/`)
| Command | Effect |
|---------|--------|
| `npm run seed` | Roles only (12), idempotent |
| `npm run seed:ceo` | Create/assert protected CEO account |
| `npm run seed:doa` | Seed Delegation-of-Authority rules |
| `npm run seed:demo` | ~100 linked forms + workflows |
| `npm run seed:exec` | ~450 workflow executions (for analytics) |
| `npm run seed:real` | Full realistic dataset (users, forms, workflows, responses, tasks) |
| `npm run clean-demo` | Remove demo data |
| `node seeds/backfillDepartments.js` | One-time: normalize/backfill Form & Workflow `department` |
| `node seeds/mergeSuperAdmin.js` | One-time: merge legacy `Super Admin` → `Admin` |

---

## 12. Environment Variables

### `server/.env`
| Variable | Purpose |
|----------|---------|
| `PORT` | API port (default 5000) |
| `NODE_ENV` | `development` / `production` |
| `CLIENT_URL` | Allowed CORS origins (comma-separated) |
| `USE_MEMORY_DB` | `true` → in-memory MongoDB in dev when no URI |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | Token expiry (default `7d`) |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Dev bootstrap admin credentials |
| `LLM_PROVIDER` | `nvidia` or `gemini` (enables AI form draft / assistant / routing) |
| `NVIDIA_API_KEY` / `NVIDIA_MODEL` | NVIDIA NIM config |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Google Gemini config |
| `MAILTRAP_HOST/PORT/USER/PASS` | SMTP (dev email via Mailtrap) |
| `SENDER_NAME` / `SENDER_EMAIL` | Email sender identity |
| `CEO_NAME/EMAIL/PASSWORD/DEPT` | Overrides for `seedCeo.js` |

### `frontend/.env`
| Variable | Purpose |
|----------|---------|
| `VITE_API_URL` | Backend base URL (e.g. `http://localhost:5000`) |

---

## 13. Conventions & Gotchas (for agents)

- **Departments** enum for users: `HR, Finance, IT, Operations, Sales, Legal`. Workflow/Form
  `department` is a free string surfaced in the UI as `category`; run the backfill script
  to keep it consistent.
- **Backend uses `bcryptjs`** (not `bcrypt`).
- **Package names differ** from the product name: frontend = `workflow`, backend = `flowsphere-server`. Legacy `flowsphere_*` localStorage keys remain.
- **AI features are optional** — everything degrades gracefully when no `LLM_PROVIDER` is set
  (assistant falls back to an offline knowledge base; AI form-draft/routing are hidden/skipped).
- **Department RBAC is currently enforced in the UI**; server-side department filtering on
  list/mutation endpoints and department-scoped analytics/KPIs are a **planned backend phase**.
- **`Register.jsx` exists but is not routed** in `App.jsx` (accounts are created via
  admin invite in `/admin`), and login has no self-serve register link.
- **Reusable UI kit** lives in `frontend/src/components/ui/` (`Button`, `Card`, `Badge`,
  `Modal`, `Table`+`Pagination`, `Input`/`Field`/`Select`, `Skeleton`, `Toast`, `Drawer`,
  `EmptyState`, `PageHeader`). Prefer these over one-off components.
- **Client stores** (`frontend/src/lib/*Store.js`) use `useSyncExternalStore`; they fetch
  the full dataset and slice/filter client-side (forms, workflows, tasks, notifications).

---

*This document is a living overview. When you add a route, page, model, or permission,
update the relevant table here so the file stays an accurate map of the system.*
