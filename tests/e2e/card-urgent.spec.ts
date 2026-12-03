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

async function fillCard(page: Page) {
  await page.goto('/cartao')
  await page.getByLabel('Nome', { exact: true }).fill('Maria Teste')
  await page.getByLabel('Idade (opcional)').fill('41')
  await page.getByRole('button', { name: 'Escrita' }).click()
  await page.getByLabel('Alergias (opcional)').fill('dipirona')
  await page.getByLabel('Tipo sanguíneo (opcional)').selectOption('O-')
  await page.getByLabel('Endereço (opcional)').fill('Rua das Flores, 100')
  await page.getByRole('button', { name: 'Salvar cartão' }).click()
  await expect(page.getByRole('status')).toContainText('Cartão salvo neste celular.')
}

test('cartão: mostra erros em português e foca no resumo', async ({ page }) => {
  await page.goto('/cartao')
  await page.getByLabel('Idade (opcional)').fill('muitos')
  await page.getByRole('button', { name: 'Salvar cartão' }).click()
  const alert = page.getByRole('alert')
  await expect(alert).toBeFocused()
  await expect(alert).toContainText('Nome: Escreva o nome.')
  await expect(alert).toContainText('Idade: Escreva só números, de 0 a 130.')
  await expect(page.getByLabel('Nome', { exact: true })).toHaveAttribute('aria-invalid', 'true')
  await expectNoSeriousA11yIssues(page)
})

test('cartão salvo aparece no resumo do profissional e na urgência', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url() + (request.postData() ?? '')))

  await fillCard(page)
  await expect(page.getByText('dipirona')).toBeVisible()
  await expect(page.getByText('não informado').first()).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  await page.goto('/profissional')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sou surdo(a). Uso Libras. Prefiro escrita.' }),
  ).toBeVisible()
  await expect(page.getByTestId('summary')).toContainText('Alergia informada: dipirona.')

  await page.goto('/urgente')
  await page.getByRole('button', { name: 'Pedir para alguém ligar 192' }).click()
  await expect(page.getByText('Maria Teste')).toBeVisible()
  await expect(page.getByText('Rua das Flores, 100')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ligar 192' })).toHaveAttribute('href', 'tel:192')

  // Privacidade: nenhum pedido de rede leva os dados da pessoa.
  for (const sent of requests) {
    expect(sent).not.toContain('Maria')
    expect(sent).not.toContain('dipirona')
    expect(sent).not.toContain('Flores')
  }
})

test('apagar tudo pede confirmação e apaga o cartão', async ({ page }) => {
  await fillCard(page)
  await page.getByRole('button', { name: 'Apagar tudo' }).click()
  const dialog = page.getByRole('dialog', { name: 'Apagar tudo?' })
  await expect(dialog).toContainText('Não dá para desfazer.')
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Sim, apagar tudo' }).click()

  await expect(page.getByText('Tudo foi apagado deste celular')).toBeVisible()
  await page.goto('/cartao')
  await expect(page.getByRole('button', { name: 'Salvar cartão' })).toBeVisible()
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('')
})

test('urgência: mensagem, alertas e texto para ligar', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'URGENTE' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'SOU SURDO(A). PRECISO DE AJUDA.' }),
  ).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  await page.getByRole('button', { name: 'Mostrar o que sinto' }).click()
  // Só os alertas da seção 5.
  await expect(page.getByRole('list').getByRole('button')).toHaveCount(9)
  await page.getByRole('button', { name: 'Falta de ar' }).click()
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.getByText('Estou com: falta de ar.')).toBeVisible()

  await page.getByRole('button', { name: 'Pedir para alguém ligar 192' }).click()
  await expect(page.getByText('Por favor, ligue para o SAMU: 192.')).toBeVisible()
  await expect(page.getByText('Chamar 192')).toBeVisible()
  await expectNoSeriousA11yIssues(page)
})
