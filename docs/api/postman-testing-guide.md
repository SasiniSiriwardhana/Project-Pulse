# Postman Testing Guide – ProjectPulse Day 02

## 1. Importing the Collection
1. Open Postman.
2. Click **Import** and select [ProjectPulse-Day02.postman_collection.json](file:///c:/Users/User/Project-Plus/backend/postman/ProjectPulse-Day02.postman_collection.json).
3. Ensure the backend server is running locally at `http://localhost:5000` with a connected PostgreSQL database.

## 2. Collection Variables
| Variable | Description |
| :--- | :--- |
| `baseUrl` | Defaults to `http://localhost:5000/api` |
| `token` | JWT Bearer token returned from `POST /auth/login` |
| `projectId` | ID returned from `POST /projects` |
| `taskId` | ID returned from `POST /tasks` |
| `userId` | Target user ID for member & task assignment |

## 3. Recommended Manual Verification Sequence
1. **Health Check:** Run `GET /health` to confirm `status: "ONLINE"`.
2. **Register & Login:**
   - Run `POST /auth/register` to create an account (`TEAM_MEMBER` default).
   - *(Note: To test `PROJECT_MANAGER` / `ADMIN` routes against live PostgreSQL, promote a test user's `role` in PostgreSQL or via Prisma Studio `npx prisma studio`.)*
   - Run `POST /auth/login`, copy the returned `data.token` into `{{token}}`.
3. **Current User:** Run `GET /auth/me` with `Bearer {{token}}`.
4. **Projects & Members:**
   - Create a project (`POST /projects`) as a `PROJECT_MANAGER` or `ADMIN`, save `data.project.id` into `{{projectId}}`.
   - Assign a team member (`POST /projects/{{projectId}}/members`), verify duplicate assignment returns `409 Conflict`.
5. **Tasks:**
   - Create a task (`POST /tasks`) assigned to the project member, save `data.task.id` into `{{taskId}}`.
   - Update task status (`PUT /tasks/{{taskId}}`) as the assigned member (`status: "IN_PROGRESS"`).
   - Verify unauthorized users receive `403 Forbidden` or `401 Unauthorized`.
