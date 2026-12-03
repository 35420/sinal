import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'

const routes = [
  '/',
  '/boas-vindas',
  '/urgente',
  '/explicar',
  '/profissional',
  '/perguntas',
  '/perguntas/q_diabetes',
  '/perguntas/i_lie_down',
  '/escrever',
  '/cartao',
  '/direitos',
  '/sobre',
  '/sinais',
  '/ouvir',
  '/rota-que-nao-existe',
]

test.describe('acessibilidade (axe)', () => {
  for (const route of routes) {
    test(`sem falhas sérias ou críticas em ${route}`, async ({ page }) => {
      await page.goto(route)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      const serious = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      )
      expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])
    })
  }
})

test('início sem rolagem horizontal e com botões principais de 64 px ou mais', async ({ page }) => {
  await page.goto('/')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  expect(overflow).toBe(false)

  const nav = page.getByRole('navigation', { name: 'Ações principais' })
  const links = nav.getByRole('link')
  await expect(links).toHaveCount(4)
  for (const link of await links.all()) {
    const box = await link.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(64)
  }
})

test('navega para uma tela e volta ao início', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Meu cartão' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Meu cartão' })).toBeFocused()
  await page.getByRole('link', { name: 'Voltar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'O que você precisa?' })).toBeVisible()
})

test('cabeçalho não fica embaixo da barra de hora e notificações do celular', async ({ page }) => {
  for (const route of ['/', '/sobre', '/urgente', '/boas-vindas', '/sinais']) {
    await page.goto(route)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const first = page.locator('header').locator('a, button, img').first()
    const before = (await first.boundingBox())!.y
    // No Android, o Capacitor informa o tamanho da barra nesta variável.
    await page.evaluate(() =>
      document.documentElement.style.setProperty('--safe-area-inset-top', '48px'),
    )
    await expect
      .poll(async () => Math.round((await first.boundingBox())!.y - before), { message: route })
      .toBe(48)
    expect((await first.boundingBox())!.y).toBeGreaterThanOrEqual(48)
  }
})

test('nenhum botão do app fica embaixo dos botões do Android', async ({ page }) => {
  for (const route of ['/', '/sobre', '/urgente', '/boas-vindas', '/explicar/onde']) {
    await page.goto(route)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.evaluate(() =>
      document.documentElement.style.setProperty('--safe-area-inset-bottom', '48px'),
    )
    // Em qualquer ponto da rolagem, o que aparece atrás dos botões é só fundo liso.
    const touched = await page.evaluate(async () => {
      const found: string[] = []
      for (let y = 0; y <= document.documentElement.scrollHeight; y += 60) {
        scrollTo(0, y)
        await new Promise((resolve) => requestAnimationFrame(resolve))
        for (const x of [60, 180, 300]) {
          const at = document.elementFromPoint(x, innerHeight - 24)
          if (at?.closest('a, button, label, input, p, h1, h2, h3'))
            found.push(at.textContent!.slice(0, 30))
        }
      }
      return found
    })
    expect(touched, route).toEqual([])
  }
})

test('nenhuma requisição sai para outro domínio', async ({ page, baseURL }) => {
  const external: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.origin !== new URL(baseURL!).origin && url.protocol.startsWith('http')) {
      external.push(url.origin)
    }
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Sobre' }).click()
  await page.waitForLoadState('networkidle')
  expect(external).toEqual([])
})

test('abre sem internet depois do primeiro carregamento', async ({ page, context }) => {
  await page.goto('/')
  // Espera o service worker terminar de instalar o precache.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // Com registerType 'prompt', ele só controla a página a partir da próxima abertura.
  await page.reload()
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'O que você precisa?' })).toBeVisible()
  await page.getByRole('link', { name: 'Meus direitos' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Meus direitos' })).toBeVisible()
  await context.setOffline(false)
})

test.describe('zoom de 200% num celular de 360 px (tela de 180 px)', () => {
  test.use({ viewport: { width: 180, height: 400 } })

  for (const route of [
    '/',
    '/explicar/onde',
    '/explicar/o-que',
    '/explicar/quanto',
    '/perguntas',
  ]) {
    test(`sem rolagem lateral em ${route}`, async ({ page }) => {
      await page.goto(route)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(overflow).toBe(false)
    })
  }

  test('"Pele" e "Corpo todo" mostram a palavra inteira numa linha', async ({ page }) => {
    await page.goto('/explicar/onde')
    for (const name of ['Pele', 'Corpo todo']) {
      const label = page.getByRole('button', { name }).getByText(name, { exact: true })
      const box = (await label.boundingBox())!
      // Uma linha de texto de 18 px tem menos de 40 px de altura.
      expect(box.height).toBeLessThan(40)
    }
  })
})

test('a frase do profissional aparece grande, com as mãos, sem internet', async ({
  page,
  context,
}) => {
  await page.goto('/ouvir')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await page.getByLabel('Frase').fill('O senhor já tomou a vacina contra hemorragia?')
  await page.getByRole('button', { name: 'Mostrar ao paciente' }).click()
  await expect(page.getByTestId('shown-phrase')).toContainText('já tomou a vacina')
  // Todas as fotos das mãos vieram de dentro do app.
  const photos = page.locator('img[src^="/alphabet/"]')
  await expect(photos).toHaveCount(37)
  await expect
    .poll(() =>
      photos.evaluateAll((all) => (all as HTMLImageElement[]).every((img) => img.naturalWidth > 0)),
    )
    .toBe(true)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([])
  // Zoom de 200% num celular de 360 px.
  await page.setViewportSize({ width: 180, height: 400 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ).toBe(false)
  await context.setOffline(false)
})

test('queixa completa sem internet, até o resumo', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await context.setOffline(true)

  await page.goto('/explicar/onde')
  await page.getByRole('checkbox', { name: 'Barriga' }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Enjoo' }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: '5 de 10' }).click()
  await page.getByRole('button', { name: 'Ontem' }).click()
  await page.getByRole('link', { name: 'Mostrar ao profissional' }).click()
  await expect(page.getByTestId('summary')).toContainText(
    'Enjoo.Local: barriga.Quanto incomoda: 5 de 10.Começou ontem.',
  )
  await context.setOffline(false)
})
