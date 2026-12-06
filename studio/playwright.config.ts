import { defineConfig } from '@playwright/test'

const external = process.env.STUDIO_PREVIEW_URL
const executablePath = process.env.STUDIO_CHROMIUM_PATH
export default defineConfig({
  testDir: './checks',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: external ?? 'http://127.0.0.1:4177',
    viewport: { width: 1440, height: 980 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: external ? undefined : {
    command: 'npm exec -- vite --host 127.0.0.1 --port 4177 --strictPort',
    url: 'http://127.0.0.1:4177',
    reuseExistingServer: !process.env.CI,
  },
})
