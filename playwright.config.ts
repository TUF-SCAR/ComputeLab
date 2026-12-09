import { defineConfig, devices } from '@playwright/test'

export const missingConfigUrl = 'http://127.0.0.1:4174'
const testUrl = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: testUrl,
    trace: 'retain-on-failure',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: [
    {
      command:
        'vite build --outDir .cache/browser-dist && vite preview --outDir .cache/browser-dist --host 127.0.0.1 --port 4173 --strictPort',
      url: testUrl,
      timeout: 60_000,
      env: {
        VITE_SUPABASE_URL: 'https://computelab-test.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_browser_test',
      },
    },
    {
      command: 'vite --host 127.0.0.1 --port 4174 --strictPort',
      url: missingConfigUrl,
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
    },
  ],
})
