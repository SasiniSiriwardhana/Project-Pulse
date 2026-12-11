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

describe('Project Management & Member Assignment APIs', () => {
  let admin
  let pm1
  let pm2
  let member1
  let outsider

  beforeEach(async () => {
    store.reset()
    admin = await createSeedUser({ name: 'Admin', email: 'admin@pp.dev', role: 'ADMIN' })
    pm1 = await createSeedUser({ name: 'PM One', email: 'pm1@pp.dev', role: 'PROJECT_MANAGER' })
    pm2 = await createSeedUser({ name: 'PM Two', email: 'pm2@pp.dev', role: 'PROJECT_MANAGER' })
    member1 = await createSeedUser({ name: 'Member One', email: 'm1@pp.dev', role: 'TEAM_MEMBER' })
    outsider = await createSeedUser({ name: 'Outsider', email: 'out@pp.dev', role: 'TEAM_MEMBER' })
  })

  it('POST /api/projects creates project for PM and rejects TEAM_MEMBER', async () => {
    const denied = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${member1.token}`)
      .send({
        title: 'Unauthorized Project',
        startDate: '2026-12-01',
        endDate: '2026-12-31'
      })
    expect(denied.status).toBe(403)

    const badDate = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pm1.token}`)
      .send({
        title: 'Bad Dates Project',
        startDate: '2026-12-31',
        endDate: '2026-12-01'
      })
    expect(badDate.status).toBe(400)

    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pm1.token}`)
      .send({
        title: 'ProjectPulse Core API',
        description: 'Day 02 backend implementation',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        status: 'ACTIVE'
      })

    expect(res.status).toBe(201)
    expect(res.body.data.project.title).toBe('ProjectPulse Core API')
    expect(res.body.data.project.members).toHaveLength(1)
    expect(res.body.data.project.members[0].userId).toBe(pm1.user.id)
  })

  it('handles listing, details, update, member assignment, duplicate prevention, and deletion', async () => {
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pm1.token}`)
      .send({
        title: 'Alpha Platform',
        startDate: '2026-12-01',
        endDate: '2026-12-20'
      })
    const projectId = createRes.body.data.project.id

    // Assign member1
    const assignRes = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${pm1.token}`)
      .send({ userId: member1.user.id, role: 'DEVELOPER' })
    expect(assignRes.status).toBe(201)

    // Prevent duplicate assignment
    const dupAssign = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${pm1.token}`)
      .send({ userId: member1.user.id })
    expect(dupAssign.status).toBe(409)

    // List members as assigned member1
    const membersRes = await request(app)
      .get(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${member1.token}`)
    expect(membersRes.status).toBe(200)
    expect(membersRes.body.data.members).toHaveLength(2)

    // Outsider cannot read project details
    const outsiderRes = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${outsider.token}`)
    expect(outsiderRes.status).toBe(403)

    // Member1 sees the project in list; outsider sees 0
    const memberList = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${member1.token}`)
    expect(memberList.body.data.projects).toHaveLength(1)

    const outsiderList = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${outsider.token}`)
    expect(outsiderList.body.data.projects).toHaveLength(0)

    // Admin sees all
    const adminList = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${admin.token}`)
    expect(adminList.body.data.projects).toHaveLength(1)

    // Non-owner PM2 cannot update PM1's project
    const pm2Update = await request(app)
      .put(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${pm2.token}`)
      .send({ title: 'Hijacked' })
    expect(pm2Update.status).toBe(403)

    // Owner PM1 can update
    const pm1Update = await request(app)
      .put(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${pm1.token}`)
      .send({ title: 'Alpha Platform v2', status: 'ACTIVE' })
    expect(pm1Update.status).toBe(200)
    expect(pm1Update.body.data.project.title).toBe('Alpha Platform v2')

    // Remove member1
    const removeMember = await request(app)
      .delete(`/api/projects/${projectId}/members/${member1.user.id}`)
      .set('Authorization', `Bearer ${pm1.token}`)
    expect(removeMember.status).toBe(200)

    // Delete project
    const deleteRes = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${pm1.token}`)
    expect(deleteRes.status).toBe(200)
  })
})
