import { expect, test } from './fixtures'

test('pergunta respondida aparece como última resposta e no histórico', async ({ page }) => {
  await page.goto('/perguntas')
  await page.getByRole('link', { name: 'Tem diabetes?' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tem diabetes?' })).toBeFocused()
  await expect(page.getByText('Vídeo em Libras em produção.')).toBeVisible()
  await page.getByRole('button', { name: 'NÃO', exact: true }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Perguntas' })).toBeVisible()
  const last = page.getByRole('region', { name: /Última resposta/ })
  await expect(last).toContainText('Tem diabetes?')
  await expect(last).toContainText('NÃO')
  const history = page.getByRole('region', { name: 'Histórico' })
  await expect(history.getByRole('listitem')).toHaveCount(1)
  await expect(history).toContainText('Resposta: Não')
})

test('busca acha pergunta sem acento', async ({ page }) => {
  await page.goto('/perguntas')
  await page.getByLabel('Buscar pergunta').fill('pressao')
  await expect(page.getByText('2 perguntas')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tem pressão alta?' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Vou medir sua pressão.' })).toBeVisible()
  await page.getByLabel('Buscar pergunta').fill('xyz')
  await expect(page.getByText('Nenhuma pergunta encontrada.')).toBeVisible()
})

test('"Não entendi" oferece outros caminhos', async ({ page }) => {
  await page.goto('/perguntas')
  await page.getByRole('link', { name: 'Respire fundo.' }).click()
  await expect(page.getByRole('button', { name: 'ENTENDI', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'NÃO ENTENDI' }).click()

  await expect(page.getByRole('heading', { name: 'Vamos tentar de outro jeito' })).toBeVisible()
  await page.getByRole('button', { name: 'Pedir intérprete' }).click()
  await expect(page.getByText('Por favor, chame um intérprete de Libras.')).toBeVisible()
  await expect(
    page.getByText('Por favor, chame um intérprete de Libras.').locator('..'),
  ).toBeFocused()

  await page.getByRole('link', { name: 'Escrever ou desenhar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Escrever ou desenhar' })).toBeVisible()
  await page.getByRole('link', { name: 'Voltar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Respire fundo.' })).toBeVisible()

  // O "não entendi" fica registrado no histórico.
  await page.getByRole('link', { name: 'Voltar' }).click()
  await expect(page.getByRole('region', { name: 'Histórico' })).toContainText(
    'Resposta: Não entendi',
  )
})

test('encerrar atendimento apaga queixa e histórico', async ({ page }) => {
  await page.goto('/explicar/onde')
  await page.getByRole('checkbox', { name: 'Peito' }).click()
  await page.goto('/perguntas')
  await page.getByRole('link', { name: 'Teve febre?' }).click()
  await page.getByRole('button', { name: 'SIM', exact: true }).click()

  await page.getByRole('button', { name: 'Encerrar atendimento' }).click()
  const dialog = page.getByRole('dialog', { name: 'Encerrar atendimento?' })
  await expect(dialog).toContainText('O seu cartão de saúde continua salvo.')
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Sim, encerrar' }).click()

  await expect(page.getByText('Atendimento encerrado.')).toBeVisible()
  await page.goto('/perguntas')
  await expect(page.getByText('Nenhuma pergunta feita ainda.')).toBeVisible()
  await page.goto('/explicar/onde')
  await expect(page.getByText('Nada marcado ainda.')).toBeVisible()
})

test('quadro: escrever, desenhar e limpar', async ({ page }) => {
  await page.goto('/escrever')
  await page.getByLabel('Escreva aqui').fill('Estou com muita dor')
  await page.getByRole('button', { name: 'Desenhar' }).click()

  const canvas = page.getByRole('img', { name: /Área de desenho/ })
  const box = (await canvas.boundingBox())!
  // "Limpar desenho" fica acima do quadro: não precisa rolar a tela para alcançar.
  const clearBox = (await page.getByRole('button', { name: 'Limpar desenho' }).boundingBox())!
  expect(clearBox.y).toBeLessThan(box.y)
  await page.mouse.move(box.x + 40, box.y + 40)
  await page.mouse.down()
  await page.mouse.move(box.x + 160, box.y + 120, { steps: 8 })
  await page.mouse.up()

  const inkPixels = () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
      let count = 0
      for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) count++
      return count
    })
  expect(await inkPixels()).toBeGreaterThan(0)

  // O texto continua lá ao voltar para "Escrever".
  await page.getByRole('button', { name: 'Escrever' }).click()
  await expect(page.getByLabel('Escreva aqui')).toHaveValue('Estou com muita dor')

  await page.getByRole('button', { name: 'Desenhar' }).click()
  await page.getByRole('button', { name: 'Limpar desenho' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sim, apagar' }).click()
  expect(await inkPixels()).toBe(0)
  await expect(page.getByRole('button', { name: 'Limpar desenho' })).toBeDisabled()
})
