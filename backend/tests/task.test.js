import { describe, it, expect, beforeEach, vi } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { createMockPrismaStore } from './helpers/mockPrisma.js'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'vitest_test_jwt_secret_key_for_day_02_suite'
process.env.JWT_EXPIRES_IN = '1h'

const store = createMockPrismaStore()

vi.mock('../src/config/db.js', () => ({
  default: store.prismaMock,
  connectDatabase: vi.fn(),
  disconnectDatabase: vi.fn()
}))

const { default: app } = await import('../src/app.js')

const createSeedUser = async ({ name, email, role }) => {
  const password = await bcrypt.hash('Password123', 4)
  const user = await store.prismaMock.user.create({
    data: { name, email, password, role }
  })
  const token = jwt.sign({ sub: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET)
  return { user, token }
}

describe('Task Management APIs', () => {
  let pm
  let member
  let outsider
  let projectId

  beforeEach(async () => {
    store.reset()
    pm = await createSeedUser({ name: 'PM', email: 'pm@pp.dev', role: 'PROJECT_MANAGER' })
    member = await createSeedUser({ name: 'Dev', email: 'dev@pp.dev', role: 'TEAM_MEMBER' })
    outsider = await createSeedUser({ name: 'Other', email: 'other@pp.dev', role: 'TEAM_MEMBER' })

    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pm.token}`)
      .send({
        title: 'Task Test Project',
        startDate: '2026-12-01',
        endDate: '2026-12-30'
      })
    projectId = projRes.body.data.project.id

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${pm.token}`)
      .send({ userId: member.user.id, role: 'DEVELOPER' })
  })

  it('POST /api/tasks creates task, rejects non-member assignee, and rejects invalid project', async () => {
    const invalidProj = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pm.token}`)
      .send({
        title: 'Orphan Task',
        dueDate: '2026-12-15',
        projectId: 'nonexistent_id'
      })
    expect(invalidProj.status).toBe(404)

    const nonMemberAssign = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pm.token}`)
      .send({
        title: 'Invalid Assignee Task',
        dueDate: '2026-12-15',
        projectId,
        assigneeId: outsider.user.id
      })
    expect(nonMemberAssign.status).toBe(400)

    const memberCreate = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${member.token}`)
      .send({
        title: 'Member Attempt',
        dueDate: '2026-12-15',
        projectId
      })
    expect(memberCreate.status).toBe(403)

    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pm.token}`)
      .send({
        title: 'Implement JWT Auth',
        description: 'Add auth middleware and tests',
        priority: 'URGENT',
        dueDate: '2026-12-15',
        projectId,
        assigneeId: member.user.id
      })

    expect(res.status).toBe(201)
    expect(res.body.data.task.title).toBe('Implement JWT Auth')
    expect(res.body.data.task.priority).toBe('URGENT')
    expect(res.body.data.task.assigneeId).toBe(member.user.id)
  })

  it('enforces access control on listing, updating status, and deleting tasks', async () => {
    const createRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pm.token}`)
      .send({
        title: 'Write API Docs',
        priority: 'HIGH',
        dueDate: '2026-12-18',
        projectId,
        assigneeId: member.user.id
      })
    const taskId = createRes.body.data.task.id

    // Member can list and view task
    const listRes = await request(app)
      .get(`/api/tasks?projectId=${projectId}`)
      .set('Authorization', `Bearer ${member.token}`)
    expect(listRes.status).toBe(200)
    expect(listRes.body.data.tasks).toHaveLength(1)

    // Outsider cannot view task or project tasks
    const outsiderList = await request(app)
      .get(`/api/tasks?projectId=${projectId}`)
      .set('Authorization', `Bearer ${outsider.token}`)
    expect(outsiderList.status).toBe(403)

    const outsiderGet = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${outsider.token}`)
    expect(outsiderGet.status).toBe(403)

    // Assigned member can update task status
    const statusUpdate = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ status: 'IN_PROGRESS' })
    expect(statusUpdate.status).toBe(200)
    expect(statusUpdate.body.data.task.status).toBe('IN_PROGRESS')

    // Assigned member cannot change restricted fields like priority
    const forbiddenFieldUpdate = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ priority: 'LOW' })
    expect(forbiddenFieldUpdate.status).toBe(403)

    // Team member cannot delete task
    const memberDelete = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${member.token}`)
    expect(memberDelete.status).toBe(403)

    // PM can delete task
    const pmDelete = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${pm.token}`)
    expect(pmDelete.status).toBe(200)
  })
})
