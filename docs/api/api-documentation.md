# ProjectPulse Backend API Documentation (Day 02)

## Base URL
`http://localhost:5000/api`

## Standard Response Envelope
- **Success:**
  ```json
  {
    "success": true,
    "message": "Operation completed successfully",
    "data": {}
  }
  ```
- **Error:**
  ```json
  {
    "success": false,
    "message": "Error summary",
    "errors": [
      { "field": "email", "message": "Please provide a valid email address" }
    ]
  }
  ```

---

## 1. System Health
### `GET /api/health`
- **Access:** Public
- **Response (200 OK):** Returns service status, version, timestamp, uptime, and environment.

---

## 2. Authentication (`/api/auth`)

### `POST /api/auth/register`
- **Access:** Public (never allows `ADMIN` self-assignment; assigns `TEAM_MEMBER` by default)
- **Body:** `{ "name": "string", "email": "string", "password": "string (min 8, 1 letter + 1 digit)" }`
- **Responses:** `201 Created`, `400 Bad Request` (validation), `403 Forbidden` (attempt to set `ADMIN`), `409 Conflict` (duplicate email)

### `POST /api/auth/login`
- **Access:** Public
- **Body:** `{ "email": "string", "password": "string" }`
- **Responses:** `200 OK` (returns `{ user, token }`), `401 Unauthorized`

### `GET /api/auth/me`
- **Access:** Authenticated (`Authorization: Bearer <token>`)
- **Responses:** `200 OK` (returns `{ user }`), `401 Unauthorized`

### `POST /api/auth/logout`
- **Access:** Authenticated (`Authorization: Bearer <token>`)
- **Strategy:** Stateless JWT logout acknowledgement; client discards token from local storage.
- **Responses:** `200 OK`

---

## 3. Projects & Members (`/api/projects`)

### `POST /api/projects`
- **Access:** `ADMIN`, `PROJECT_MANAGER`
- **Body:** `{ "title": "string", "description?": "string", "department?": "string", "status?": "PLANNING|ACTIVE|ON_HOLD|COMPLETED|CANCELLED", "priority?": "LOW|MEDIUM|HIGH|CRITICAL", "startDate": "ISO date", "endDate": "ISO date" }`
- **Behavior:** Validates `endDate >= startDate`. Creates project and auto-assigns creator as `LEAD` in `ProjectMember`.
- **Responses:** `201 Created`, `400 Bad Request`, `403 Forbidden`

### `GET /api/projects`
- **Access:** Authenticated (`ADMIN` sees all; `PROJECT_MANAGER` & `TEAM_MEMBER` see owned or assigned projects)
- **Query Params:** `?status=...&priority=...&search=...`
- **Responses:** `200 OK`

### `GET /api/projects/:id`
- **Access:** Authenticated (`ADMIN`, project owner, or project member)
- **Responses:** `200 OK`, `403 Forbidden`, `404 Not Found`

### `PUT /api/projects/:id`
- **Access:** `ADMIN` or owning `PROJECT_MANAGER`
- **Responses:** `200 OK`, `400 Bad Request`, `403 Forbidden`, `404 Not Found`

### `DELETE /api/projects/:id`
- **Access:** `ADMIN` or owning `PROJECT_MANAGER`
- **Responses:** `200 OK`, `403 Forbidden`, `404 Not Found`

### `POST /api/projects/:id/members`
- **Access:** `ADMIN` or owning `PROJECT_MANAGER`
- **Body:** `{ "userId": "string", "role?": "LEAD|DEVELOPER|DESIGNER|QA|MEMBER" }`
- **Responses:** `201 Created`, `403 Forbidden`, `404 Not Found`, `409 Conflict` (already assigned)

### `GET /api/projects/:id/members`
- **Access:** Authenticated (`ADMIN`, project owner, or project member)
- **Responses:** `200 OK`, `403 Forbidden`, `404 Not Found`

### `DELETE /api/projects/:id/members/:userId`
- **Access:** `ADMIN` or owning `PROJECT_MANAGER`
- **Responses:** `200 OK`, `400 Bad Request` (cannot remove owner), `403 Forbidden`, `404 Not Found`

---

## 4. Tasks (`/api/tasks`)

### `POST /api/tasks`
- **Access:** `ADMIN` or authorized `PROJECT_MANAGER` (project owner or member)
- **Body:** `{ "title": "string", "description?": "string", "priority?": "LOW|MEDIUM|HIGH|URGENT", "status?": "TODO|IN_PROGRESS|IN_REVIEW|COMPLETED", "dueDate": "ISO date", "projectId": "string", "assigneeId?": "string" }`
- **Behavior:** Verifies project exists and assignee belongs to the project.
- **Responses:** `201 Created`, `400 Bad Request`, `403 Forbidden`, `404 Not Found`

### `GET /api/tasks`
- **Access:** Authenticated (`ADMIN` sees all; others see tasks in projects they own or belong to)
- **Query Params:** `?projectId=...&status=...&priority=...&assigneeId=...`
- **Responses:** `200 OK`, `403 Forbidden`, `404 Not Found`

### `GET /api/tasks/:id`
- **Access:** Authenticated (project participant, assignee, or `ADMIN`)
- **Responses:** `200 OK`, `403 Forbidden`, `404 Not Found`

### `PUT /api/tasks/:id` (and `PATCH /api/tasks/:id/status`)
- **Access:**
  - `ADMIN` or authorized `PROJECT_MANAGER`: Full task field updates (title, description, priority, status, dueDate, assigneeId).
  - Assigned `TEAM_MEMBER`: Permitted to update `status` and `description` only; other fields return `403 Forbidden`.
- **Responses:** `200 OK`, `400 Bad Request`, `403 Forbidden`, `404 Not Found`

### `DELETE /api/tasks/:id`
- **Access:** `ADMIN` or authorized `PROJECT_MANAGER`
- **Responses:** `200 OK`, `403 Forbidden`, `404 Not Found`
