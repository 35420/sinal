import { defineConfig } from '@playwright/test'
import base from './playwright.config'

/** Gera as imagens do README: npm run screenshots */
export default defineConfig({
  ...base,
  testDir: 'tests/screenshots',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  projects: [
    {
      name: 'screenshots',
      use: {
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
})
