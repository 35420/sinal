import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './fixtures'

async function expectNoSeriousA11yIssues(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  )
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])
}

test('queixa completa no caminho básico em 8 toques', async ({ page }) => {
  // Roda o axe em 6 telas: em máquina lenta passa de 60 s.
  test.slow()
  await page.goto('/')
  let taps = 0
  const tap = async (locator: ReturnType<Page['locator']>) => {
    await locator.click()
    taps++
  }

  await tap(page.getByRole('link', { name: 'Explicar o que sinto' }))
  await expect(page.getByText('Passo 1 de 4')).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await tap(page.getByRole('checkbox', { name: 'Peito' }))
  await tap(page.getByRole('button', { name: 'Continuar' }))

  await expect(page.getByText('Passo 2 de 4')).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await tap(page.getByRole('button', { name: 'Dor', exact: true }))
  await tap(page.getByRole('button', { name: 'Continuar' }))

  await expect(page.getByText('Passo 3 de 4')).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await tap(page.getByRole('button', { name: '8 de 10' }))

  await expect(page.getByText('Passo 4 de 4')).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await tap(page.getByRole('button', { name: 'Hoje' }))

  await expect(
    page.getByRole('heading', { level: 1, name: 'Confira antes de mostrar' }),
  ).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await tap(page.getByRole('link', { name: 'Mostrar ao profissional' }))

  expect(taps).toBeLessThanOrEqual(8)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sou surdo(a). Uso Libras.' }),
  ).toBeVisible()
  await expect(page.getByTestId('summary')).toContainText(
    'Dor no peito.Quanto incomoda: 8 de 10.Começou hoje.',
  )
  await expect(page.getByTestId('summary')).toContainText('Alergia: não informado.')
  await expect(page.getByText('Sintoma de alerta marcado: avalie agora.')).toBeVisible()
  await expectNoSeriousA11yIssues(page)
})

test('sintoma de alerta avisa na hora e leva direto ao profissional', async ({ page }) => {
  await page.goto('/explicar/onde')
  await page.getByRole('button', { name: 'Lista' }).click()
  await page.getByRole('button', { name: 'Cabeça' }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('button', { name: 'Desmaio' }).click()
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Sintoma de alerta marcado: Desmaio.')
  await expect(alert.getByRole('link', { name: 'URGENTE' })).toBeVisible()
  // URGENTE também no cabeçalho de toda tela interna.
  await expect(page.getByRole('banner').getByRole('link', { name: 'URGENTE' })).toBeVisible()
  await alert.getByRole('button', { name: 'Mostrar ao profissional agora' }).click()
  await expect(page.getByText('Sintoma de alerta marcado: avalie agora.')).toBeVisible()
})

test('corrigir pela revisão volta direto para a revisão', async ({ page }) => {
  await page.goto('/explicar/onde')
  await page.getByRole('button', { name: 'Lista' }).click()
  await page.getByRole('button', { name: 'Cabeça' }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: '3 de 10' }).click()
  await page.getByRole('button', { name: 'Ontem' }).click()

  await page.getByRole('link', { name: 'Mudar: Quanto incomoda' }).click()
  await page.getByRole('button', { name: '5 de 10' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Confira antes de mostrar' }),
  ).toBeVisible()
  await expect(page.getByText('5 de 10')).toBeVisible()

  // Sem sintoma de alerta, não aparece a faixa.
  await page.getByRole('link', { name: 'Mostrar ao profissional' }).click()
  await expect(page.getByTestId('summary')).toContainText(
    'Sintoma: não informado.Local: cabeça.Quanto incomoda: 5 de 10.Começou ontem.',
  )
  await expect(page.getByText('Sintoma de alerta marcado: avalie agora.')).toHaveCount(0)
})

test('a queixa continua lá depois de recarregar a página', async ({ page }) => {
  await page.goto('/explicar/onde')
  await page.getByRole('checkbox', { name: 'Barriga' }).click()
  await expect(page.getByText('Marcado: barriga.')).toBeVisible()
  await page.waitForTimeout(300) // gravação assíncrona no IndexedDB
  await page.reload()
  await expect(page.getByText('Marcado: barriga.')).toBeVisible()
})

test('escolhe só um lado: dor no braço direito', async ({ page }) => {
  await page.goto('/explicar/onde')
  await page.getByRole('checkbox', { name: 'Braço direito' }).click()
  await expect(page.getByRole('checkbox', { name: 'Braço esquerdo' })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Dor', exact: true }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: '4 de 10' }).click()
  await page.getByRole('button', { name: 'Ontem' }).click()
  await page.getByRole('link', { name: 'Mostrar ao profissional' }).click()
  await expect(page.getByTestId('summary')).toContainText(
    'Dor no braço direito.Quanto incomoda: 4 de 10.Começou ontem.',
  )
})

test('mapa do corpo funciona pelo teclado', async ({ page }) => {
  await page.goto('/explicar/onde')
  const chest = page.getByRole('checkbox', { name: 'Peito' })
  await chest.focus()
  await page.keyboard.press('Space')
  await expect(chest).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Costas' }).click()
  await expect(page.getByRole('checkbox', { name: 'Costas' })).toBeVisible()
})

test('tocar na boca marca só a boca (e não a garganta)', async ({ page }) => {
  await page.goto('/explicar/onde')
  // Clique no centro da boca no desenho, como um dedo faria.
  const mouth = page.locator('[data-region="mouth"] ellipse')
  const box = (await mouth.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.getByText('Marcado: boca.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Garganta' })).toHaveAttribute(
    'aria-checked',
    'false',
  )
})
