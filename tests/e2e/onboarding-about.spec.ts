import { expect, test as freshTest } from '@playwright/test'
import { test } from './fixtures'

freshTest('primeiro acesso: 3 telas, oferta do cartão e não aparece de novo', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/boas-vindas$/)
  await expect(page.getByRole('button', { name: 'Pular' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'URGENTE' })).toBeVisible()

  await expect(page.getByText('1 de 3')).toBeVisible()
  await expect(page.getByText('Vídeo em Libras em produção.')).toBeVisible()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByText('2 de 3')).toBeVisible()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByText('3 de 3')).toBeVisible()
  await page.getByRole('button', { name: 'Continuar' }).click()

  await expect(
    page.getByRole('heading', { level: 1, name: 'Quer preencher seu cartão de saúde agora?' }),
  ).toBeFocused()
  await page.getByRole('button', { name: 'Preencher cartão' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Meu cartão' })).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'O que você precisa?' })).toBeVisible()
})

freshTest('primeiro acesso: Pular vai direto ao início', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Pular' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'O que você precisa?' })).toBeVisible()
})

test('meus direitos: resumo do decreto e link oficial', async ({ page }) => {
  await page.goto('/direitos')
  await expect(page.getByText('Decreto nº 5.626, de 2005, artigo 25, inciso IX.')).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Ler o texto oficial no site do Planalto/ }),
  ).toHaveAttribute(
    'href',
    'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2005/decreto/d5626.htm',
  )
})

test('sobre: créditos, privacidade e download dos vídeos', async ({ page }) => {
  await page.goto('/sobre')
  await expect(
    page.getByText(
      'Pictogramas: Sergio Palao. Origem: ARASAAC (arasaac.org). Licença: CC BY-NC-SA. Propriedade: Governo de Aragão.',
    ),
  ).toBeVisible()
  await expect(page.getByText('Quem usar este celular pode ver os seus dados.')).toBeVisible()
  await expect(page.getByText('Ainda não foi testado com pessoas surdas')).toBeVisible()
  // Nenhum vídeo gravado ainda: o botão existe, desativado, com explicação.
  await expect(
    page.getByRole('button', { name: 'Baixar vídeos para usar sem internet' }),
  ).toBeDisabled()
  await expect(page.getByText('Ainda não há vídeos em Libras gravados.')).toBeVisible()
})
