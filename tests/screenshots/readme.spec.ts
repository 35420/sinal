import { test as freshTest } from '@playwright/test'
import { expect, test } from '../e2e/fixtures'

const shot = (name: string) => ({ path: `docs/screenshots/${name}.png`, fullPage: false })

freshTest('boas-vindas', async ({ page }) => {
  await page.goto('/boas-vindas')
  await page.screenshot(shot('01-boas-vindas'))
})

test('fluxo principal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.screenshot(shot('02-inicio'))

  await page.goto('/explicar/onde')
  await page.getByRole('checkbox', { name: 'Peito' }).click()
  await page.screenshot(shot('03-onde'))
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Dor', exact: true }).click()
  await page.getByRole('button', { name: 'Falta de ar' }).click()
  await page.screenshot(shot('04-o-que'))
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.screenshot(shot('05-quanto'))
  await page.getByRole('button', { name: '8 de 10' }).click()
  await page.getByRole('button', { name: 'Hoje' }).click()
  await page.getByRole('link', { name: 'Mostrar ao profissional' }).click()
  await expect(page.getByTestId('summary')).toBeVisible()
  await page.screenshot(shot('06-profissional'))

  await page.goto('/perguntas/q_diabetes')
  await page.screenshot(shot('07-pergunta'))

  await page.goto('/urgente')
  await page.screenshot(shot('08-urgente'))
})
