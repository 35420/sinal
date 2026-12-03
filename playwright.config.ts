import { defineConfig, devices } from '@playwright/test'

// PW_PORT permite rodar os testes num servidor próprio (com a CSP atual),
// mesmo com outro `npm run preview` aberto na 4173.
const PORT = Number(process.env.PW_PORT ?? 4173)

export default defineConfig({
  testDir: 'tests/e2e',
  // A queixa completa roda o axe em 6 telas; em máquina lenta passa de 30 s.
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    // Celular pequeno (360 px), o alvo do mobile first.
    { name: 'mobile', use: { ...devices['Galaxy S9+'], viewport: { width: 360, height: 740 } } },
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } },
    },
  ],
  // Testa o build de produção, com service worker real.
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort --bypass-lock`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
})
