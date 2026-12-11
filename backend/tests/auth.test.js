import { describe, it, expect, beforeEach, vi } from 'vitest'
import request from 'supertest'
import { createMockPrismaStore } from './helpers/mockPrisma.js'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'vitest_test_jwt_secret_key_for_day_02_suite'
process.env.JWT_EXPIRES_IN = '1h'
process.env.BCRYPT_SALT_ROUNDS = '4'

const store = createMockPrismaStore()

vi.mock('../src/config/db.js', () => ({
  default: store.prismaMock,
  connectDatabase: vi.fn(),
  disconnectDatabase: vi.fn()
}))

const { default: app } = await import('../src/app.js')

describe('Authentication & Health APIs', () => {
  beforeEach(() => {
    store.reset()
  })

  it('GET /api/health returns service online status', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.data.status).toBe('ONLINE')
  })

  it('POST /api/auth/register creates a TEAM_MEMBER without exposing password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sasini Siriwardhana',
      email: 'sasini@projectpulse.dev',
      password: 'Password123'
    })

    expect(res.status).toBe(201)
    expect(res.body.success).toBe(true)
    expect(res.body.data.user.email).toBe('sasini@projectpulse.dev')
    expect(res.body.data.user.role).toBe('TEAM_MEMBER')
    expect(res.body.data.user.password).toBeUndefined()
  })

  it('POST /api/auth/register rejects public ADMIN self-assignment', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Privilege Escalator',
      email: 'hacker@projectpulse.dev',
      password: 'Password123',
      role: 'ADMIN'
    })

    expect(res.status).toBe(403)
    expect(res.body.success).toBe(false)
  })

  it('POST /api/auth/register rejects duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'dup@projectpulse.dev',
      password: 'Password123'
    })

    const res = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'dup@projectpulse.dev',
      password: 'Password123'
    })

    expect(res.status).toBe(409)
    expect(res.body.success).toBe(false)
  })

  it('POST /api/auth/register rejects invalid registration input with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123'
    })

    expect(res.status).toBe(400)
    expect(res.body.success).toBe(false)
    expect(Array.isArray(res.body.errors)).toBe(true)
    expect(res.body.errors.length).toBeGreaterThan(0)
  })

  it('POST /api/auth/login succeeds with valid credentials and returns JWT', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@projectpulse.dev',
      password: 'Password123'
    })

    const res = await request(app).post('/api/auth/login').send({
      email: 'login@projectpulse.dev',
      password: 'Password123'
    })

    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.data.token).toBeTruthy()
    expect(res.body.data.user.password).toBeUndefined()
  })

  it('POST /api/auth/login rejects incorrect password with 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'wrongpass@projectpulse.dev',
      password: 'Password123'
    })

    const res = await request(app).post('/api/auth/login').send({
      email: 'wrongpass@projectpulse.dev',
      password: 'WrongPassword99'
    })

    expect(res.status).toBe(401)
    expect(res.body.success).toBe(false)
  })

  it('GET /api/auth/me rejects missing or invalid tokens and succeeds with valid JWT', async () => {
    const missingRes = await request(app).get('/api/auth/me')
    expect(missingRes.status).toBe(401)

    const invalidRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token')
    expect(invalidRes.status).toBe(401)

    await request(app).post('/api/auth/register').send({
      name: 'Me User',
      email: 'me@projectpulse.dev',
      password: 'Password123'
    })

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'me@projectpulse.dev',
      password: 'Password123'
    })

    const token = loginRes.body.data.token
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)

    expect(meRes.status).toBe(200)
    expect(meRes.body.data.user.email).toBe('me@projectpulse.dev')
    expect(meRes.body.data.user.password).toBeUndefined()

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
    expect(logoutRes.status).toBe(200)
    expect(logoutRes.body.data.loggedOut).toBe(true)
  })
})
