import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createApp } from '../src/app.js'
import { loadConfig } from '../src/config.js'

// One server for the whole app (the Docker image): Express serves the built frontend too.
// A fake database is enough here; none of these requests reach it.
const db = { query: async () => ({ rows: [] }) }

describe('serving the built frontend', () => {
  let dist
  let app
  beforeAll(() => {
    dist = mkdtempSync(path.join(tmpdir(), 'dist-'))
    writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>Plan Creator</title>')
    mkdirSync(path.join(dist, 'assets'))
    writeFileSync(path.join(dist, 'assets', 'app.js'), 'console.log(1)')
    app = createApp({ db, uploadDir: tmpdir(), maxUploadMb: 1, staticDir: dist })
  })
  afterAll(() => rmSync(dist, { recursive: true, force: true }))

  it('serves the page at / and its files as they are', async () => {
    const page = await request(app).get('/')
    expect(page.status).toBe(200)
    expect(page.text).toContain('<title>Plan Creator</title>')
    const script = await request(app).get('/assets/app.js')
    expect(script.status).toBe(200)
    expect(script.headers['content-type']).toMatch(/javascript/)
  })

  it('serves the page for an app address, so a refresh on /plans/3/edit works', async () => {
    const res = await request(app).get('/plans/3/edit?page=2')
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toMatch(/html/)
    expect(res.text).toContain('<title>Plan Creator</title>')
  })

  it('still answers an unknown /api address with the JSON 404, not the page', async () => {
    for (const url of ['/api/nothing-here', '/api']) {
      const res = await request(app).get(url)
      expect(res.status).toBe(404)
      expect(res.headers['content-type']).toMatch(/json/)
    }
  })

  it('a missing file is a 404, not the page in place of a script', async () => {
    const res = await request(app).get('/assets/gone.js')
    expect(res.status).toBe(404)
    expect(res.headers['content-type']).toMatch(/json/)
  })
})

describe('without a frontend (development: Vite serves it)', () => {
  it('answers / with the JSON 404', async () => {
    const app = createApp({ db, uploadDir: tmpdir(), maxUploadMb: 1 })
    const res = await request(app).get('/')
    expect(res.status).toBe(404)
    expect(res.headers['content-type']).toMatch(/json/)
  })
})

describe('STATIC_DIR', () => {
  const base = { DATABASE_URL: 'postgres://x' }
  it('is off unless set', () => {
    expect(loadConfig(base).staticDir).toBeNull()
  })
  it('is an absolute path as given, or relative to the project root', () => {
    expect(loadConfig({ ...base, STATIC_DIR: '/app/frontend/dist' }).staticDir).toBe(
      '/app/frontend/dist',
    )
    expect(loadConfig({ ...base, STATIC_DIR: 'frontend/dist' }).staticDir).toMatch(
      /\/frontend\/dist$/,
    )
  })
})
