import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { createPool } from '../src/db.js'
import { loadConfig } from '../src/config.js'
import { tmpdir } from 'node:os'

// These tests never upload, so any folder and limit will do.
const appWith = (db) => createApp({ db, uploadDir: tmpdir(), maxUploadMb: 1 })

// These tests use the test database (TEST_DATABASE_URL), never the one with your plans.
const testUrl = process.env.TEST_DATABASE_URL

describe('GET /api/health', () => {
  describe('with the test database running', () => {
    let db
    beforeAll(() => {
      if (!testUrl)
        throw new Error(
          'TEST_DATABASE_URL is not set: run the tests with `npm test` (it loads ../.env).',
        )
      db = createPool(testUrl)
    })
    afterAll(() => db?.end())

    it('reports the API and the database as up', async () => {
      const res = await request(appWith(db)).get('/api/health')
      expect(res.status).toBe(200)
      expect(res.body).toEqual({ status: 'ok', api: 'running', database: 'connected' })
    })
  })

  it('answers 503 and names the database when Postgres is unreachable', async () => {
    const brokenDb = {
      query: () => Promise.reject(new Error('connect ECONNREFUSED 127.0.0.1:5432')),
    }
    const res = await request(appWith(brokenDb)).get('/api/health')
    expect(res.status).toBe(503)
    expect(res.body).toEqual({ status: 'degraded', api: 'running', database: 'unreachable' })
  })

  it('gives up on a database that never answers', async () => {
    const hangingDb = { query: () => new Promise(() => {}) }
    const res = await request(appWith(hangingDb)).get('/api/health')
    expect(res.status).toBe(503)
    expect(res.body.database).toBe('unreachable')
  }, 5000)
})

describe('addresses and errors', () => {
  const app = appWith({ query: () => Promise.resolve() })

  it('answers unknown API addresses with a JSON 404 that says what was asked for', async () => {
    const res = await request(app).get('/api/nope')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: "There’s nothing at GET /api/nope." })
  })

  it('answers a body over 1MB with a 413 in plain words', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ x: 'a'.repeat(1_100_000) }))
    expect(res.status).toBe(413)
    expect(res.body).toEqual({ error: 'The request body is larger than the 1MB limit.' })
  })

  it('answers a malformed JSON body with a 400, not a crash', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"name":')
    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: "The request body isn't valid JSON." })
  })
})

describe('loadConfig', () => {
  it('names the missing setting and how to fix it', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL.*Copy \.env\.example to \.env/)
  })

  it('defaults the port to 3000', () => {
    expect(loadConfig({ DATABASE_URL: 'postgres://x' }).port).toBe(3000)
  })

  it('defaults uploads to backend/uploads, up to 20MB, wherever the server starts from', () => {
    const config = loadConfig({ DATABASE_URL: 'postgres://x' })
    expect(config.maxUploadMb).toBe(20)
    expect(config.uploadDir).toBe(new URL('../uploads', import.meta.url).pathname)
  })

  it('refuses a MAX_UPLOAD_MB that is not a size', () => {
    expect(() => loadConfig({ DATABASE_URL: 'postgres://x', MAX_UPLOAD_MB: 'big' })).toThrow(
      'MAX_UPLOAD_MB must be a number of megabytes above 0 (it is "big").',
    )
  })

  it('refuses a PORT that is not a port number, and says what it got', () => {
    expect(() => loadConfig({ DATABASE_URL: 'postgres://x', PORT: 'abc' })).toThrow(
      'PORT must be a whole number from 1 to 65535 (it is "abc").',
    )
  })
})
