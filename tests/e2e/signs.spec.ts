import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'

/*
 * Câmera falsa do Chromium: gera uma imagem sintética (sem pessoa).
 * Serve para testar câmera, carregamento do MediaPipe com a CSP real, medição
 * de velocidade e avisos. Reconhecer sinais de verdade exige pessoa real.
 */
// --use-fake-ui-for-media-stream: sem ele, o Chromium de teste recusa a câmera
// com NotSupportedError. A permissão continua valendo (ver o teste de câmera negada).
test.use({
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

test.describe('com câmera (falsa) permitida', () => {
  test.use({ permissions: ['camera'] })

  test('liga a câmera, carrega o MediaPipe e avisa que não há ninguém', async ({
    page,
  }, testInfo) => {
    // Teste pesado (modelo real de ~14 MB + WASM de ~15 MB; a placa de vídeo é
    // simulada por software no Chromium de teste): roda só uma vez, no perfil de celular.
    test.skip(testInfo.project.name !== 'mobile', 'roda só no perfil de celular')
    test.setTimeout(600_000)
    const cspErrors: string[] = []
    page.on('console', (msg) => {
      if (/Content Security Policy|Refused to/i.test(msg.text())) cspErrors.push(msg.text())
    })
    // Só conta requisição externa que chegou a ser concluída (as bloqueadas falham).
    const external: string[] = []
    page.on('requestfinished', (request) => {
      const url = new URL(request.url())
      if (url.protocol.startsWith('http') && url.hostname !== 'localhost') external.push(url.href)
    })

    // Celular com duas câmeras: anota qual câmera o app pediu (frente ou trás).
    await page.addInitScript(() => {
      const w = window as unknown as { facings: string[] }
      w.facings = []
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = (constraints) => {
        const video = constraints?.video
        w.facings.push(typeof video === 'object' ? String(video.facingMode) : '')
        return original(constraints)
      }
      const enumerate = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices)
      navigator.mediaDevices.enumerateDevices = async () => {
        const devices = await enumerate()
        const camera = devices.find((d) => d.kind === 'videoinput')
        return camera ? [...devices, camera] : devices
      }
    })

    await page.goto('/sinais')
    await expect(page.getByText('Recurso experimental.')).toBeVisible()

    await page.getByRole('button', { name: 'Ligar câmera' }).click()
    await expect(page.getByTestId('camera-speed')).toContainText('quadros por segundo', {
      timeout: 240_000,
    })
    // Um aviso por vez, o mais importante primeiro: sem pessoa na imagem, é o do corpo.
    await expect(page.getByText('Fique de frente para a câmera')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'Desligar câmera' })).toBeVisible()

    // O MediaPipe tenta mandar estatísticas de uso ao Google (odml.pa.googleapis.com).
    // A CSP do app bloqueia: é a única violação aceita.
    expect(cspErrors.filter((text) => !text.includes('odml.pa.googleapis.com'))).toEqual([])
    expect(external).toEqual([])

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    const serious = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    )
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])

    // Virar para a câmera de trás: pede a outra câmera e para de espelhar.
    const video = page.getByLabel('Imagem da câmera')
    await expect(video).toHaveClass(/-scale-x-100/)
    await page.getByRole('button', { name: 'Virar: usar câmera de trás' }).click()
    await expect(page.getByRole('button', { name: 'Virar: usar câmera da frente' })).toBeVisible()
    await expect(page.getByTestId('camera-speed')).toContainText('quadros por segundo', {
      timeout: 60_000,
    })
    await expect(video).not.toHaveClass(/-scale-x-100/)
    expect(await page.evaluate(() => (window as unknown as { facings: string[] }).facings)).toEqual(
      ['user', 'environment'],
    )

    // Medir os dois jeitos de analisar e continuar com a câmera ligada.
    await page.getByText('Velocidade e teste com vídeo').click()
    await expect(page.getByTestId('camera-speed')).toContainText('em segundo plano')
    await page.getByRole('button', { name: 'Achar o jeito mais rápido' }).click()
    await expect(page.getByTestId('camera-measured')).toContainText(
      /Medido: placa de vídeo \d+ ms · processador \d+ ms/,
      { timeout: 180_000 },
    )
    await expect(page.getByTestId('camera-speed')).toContainText(/Velocidade: [1-9]/, {
      timeout: 60_000,
    })
    expect(external).toEqual([])

    await page.getByRole('button', { name: 'Desligar câmera' }).click()
    await expect(page.getByText('Câmera desligada')).toBeVisible()
  })
})

test.describe('vídeo e câmera carregando juntos', () => {
  // Sem service worker: o teste precisa ver os pedidos do modelo.
  test.use({ serviceWorkers: 'block' })

  test('vídeo escolhido logo ao abrir: o modelo é baixado uma vez de cada vez', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'roda só no perfil de celular')
    test.setTimeout(240_000)
    // Baixar o modelo duas vezes ao mesmo tempo faz o cache do navegador falhar.
    let open = 0
    let most = 0
    await page.route('**/holistic_landmarker.task', async (route) => {
      open++
      most = Math.max(most, open)
      await new Promise((resolve) => setTimeout(resolve, 1500))
      await route.continue()
      open--
    })
    await page.goto('/')
    // Vídeo de 1 segundo feito na hora (sem ninguém): basta para abrir o MediaPipe.
    const video = await page.evaluate(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 240
      const ctx = canvas.getContext('2d')!
      const recorder = new MediaRecorder(canvas.captureStream(15), { mimeType: 'video/webm' })
      const chunks: Blob[] = []
      recorder.ondataavailable = (event) => chunks.push(event.data)
      const stopped = new Promise((resolve) => (recorder.onstop = resolve))
      recorder.start()
      for (let i = 0; i < 15; i++) {
        ctx.fillStyle = i % 2 ? '#446' : '#664'
        ctx.fillRect(0, 0, 320, 240)
        await new Promise((resolve) => setTimeout(resolve, 66))
      }
      recorder.stop()
      await stopped
      return [...new Uint8Array(await new Blob(chunks).arrayBuffer())]
    })
    await page.goto('/sinais')
    await page
      .getByLabel('Escolher vídeo')
      .setInputFiles({ name: 'a.webm', mimeType: 'video/webm', buffer: Buffer.from(video) })
    await expect.poll(() => most, { timeout: 60_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(6000)
    expect(most).toBe(1)
    await expect(page.getByRole('alert')).toBeHidden()
  })
})

test.describe('desligar enquanto pede a permissão', () => {
  test.use({ permissions: ['camera'] })

  test('a câmera não liga sozinha depois', async ({ page }) => {
    // Permissão demorada (como a pergunta do celular) e registro das câmeras abertas.
    await page.addInitScript(() => {
      const w = window as unknown as { streams: MediaStream[] }
      w.streams = []
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        const stream = await original(constraints)
        w.streams.push(stream)
        return stream
      }
    })
    await page.goto('/sinais')
    await page.getByRole('button', { name: 'Ligar câmera' }).click()
    await page.getByRole('button', { name: 'Desligar câmera' }).click()
    await page.waitForFunction(
      () => (window as unknown as { streams: MediaStream[] }).streams.length > 0,
    )
    await expect(page.getByText('Câmera desligada')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Ligar câmera' })).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window as unknown as { streams: MediaStream[] }).streams.every((s) =>
            s.getTracks().every((t) => t.readyState === 'ended'),
          ),
        ),
      )
      .toBe(true)
  })
})

test.describe('com câmera negada', () => {
  // Este Chromium de teste não consegue mostrar a pergunta de permissão; então
  // simulamos a recusa do navegador (NotAllowedError), como acontece no celular.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'))
    })
  })

  test('explica como liberar a câmera', async ({ page }) => {
    await page.goto('/sinais')
    await page.getByRole('button', { name: 'Ligar câmera' }).click()
    await expect(page.getByRole('alert')).toContainText('A câmera foi bloqueada')
    await expect(page.getByRole('button', { name: 'Ligar câmera' })).toBeVisible()
  })
})
