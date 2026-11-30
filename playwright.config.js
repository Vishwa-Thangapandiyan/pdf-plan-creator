import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// End-to-end tests: a real browser against the real backend and frontend.
// Playwright starts both servers (or reuses ones you already have running) and waits
// until each answers before the first test.
const systemChromium = '/usr/bin/chromium-browser'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  // One test at a time: they share the dev servers and database, and several browsers drawing
  // PDFs at once on a laptop made the first page open miss its deadline.
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    // Use the laptop's Chromium when there is one, so no extra browser download is needed.
    launchOptions: existsSync(systemChromium) ? { executablePath: systemChromium } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'API',
      command: 'npm run migrate && npm run dev', // tables up to date first
      cwd: './backend',
      url: 'http://localhost:3000/api/health', // ready when this answers 200
      reuseExistingServer: !process.env.CI,
    },
    {
      name: 'Frontend',
      command: 'npm run dev',
      cwd: './frontend',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
    },
  ],
})
