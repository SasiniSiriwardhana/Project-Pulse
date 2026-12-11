# Day 02 Backend Implementation Architecture

## Project Name: ProjectPulse
### Document Version: 1.0.0

---

## 1. Architectural Overview
The Day 02 backend implementation adopts a modular, layered Express.js architecture:
```
HTTP Request
   │
   ▼
Express App (Helmet, CORS, JSON Parser)
   │
   ▼
Routes (auth.routes.js, project.routes.js, task.routes.js)
   │
   ├──► auth.middleware.js (verifyToken -> DB user lookup)
   ├──► role.middleware.js (requireRole -> RBAC check)
   └──► validate.middleware.js (Zod request validation)
   │
   ▼
Controllers (asyncHandler + sendSuccess)
   │
   ▼
Services (Business Logic, Ownership Checks, Prisma Transactions)
   │
   ▼
Prisma ORM (db.js -> PostgreSQL)
```

---

## 2. Key Technical Decisions

### 2.1 Schema Continuity with Day 01
- Preserved Day 01's `Project.title`, `Project.ownerId`, `Task.assigneeId`, and `Risk` definitions from [database-design.md](file:///c:/Users/User/Project-Plus/docs/technical-design/database-design.md).
- Added `TaskPriority` (`LOW`, `MEDIUM`, `HIGH`, `URGENT`) and `Task.createdById` to match Day 02 task requirements without breaking Day 01's `Priority` enum on `Project`.
- Input validators accept `name` as an optional alias for `title` and `assignedToId` as an optional alias for `assigneeId` for clean client ergonomics.

### 2.2 Authentication & Stateless JWT Logout
- Passwords are hashed using `bcryptjs` with configurable work factor (`BCRYPT_SALT_ROUNDS`, default `10`).
- Public registration strictly assigns `TEAM_MEMBER` and rejects attempts to self-assign `ADMIN`.
- `verifyToken` verifies the JWT signature with `JWT_SECRET` from environment configuration and reloads the user record from PostgreSQL so deactivated accounts or updated roles are respected immediately.
- **Stateless Logout Limitation:** `POST /api/auth/logout` operates under a stateless JWT strategy where clients discard the stored token. Server-side token revocation/blacklisting (e.g., via Redis or token-version columns) is deferred to future hardening phases.

### 2.3 Role-Based Access Control & Ownership Enforcement
- **ADMIN:** Full read/write across users' projects, members, and tasks.
- **PROJECT_MANAGER:** Can create projects (automatically enrolled as `LEAD` in `ProjectMember`), manage projects they own, assign/remove members on their projects, and manage tasks within authorized projects.
- **TEAM_MEMBER:** Can view projects they belong to, view project tasks, and update `status` and `description` on tasks assigned to them. Denied (`403 Forbidden`) when attempting to create/delete projects, manage members, or alter restricted task fields.

### 2.4 Security & Centralized Error Handling
- `helmet()` sets secure HTTP response headers.
- `cors()` restricts origin access using `CLIENT_URL`.
- `errorHandler.js` normalizes `ZodError` (`400`), `ApiError`, JWT errors (`401`), and Prisma errors (`P2002` $\rightarrow$ `409`, `P2025` $\rightarrow$ `404`, `P2003` $\rightarrow$ `400`) without leaking stack traces or secrets in production.
