import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from './fixtures'

/*
 * Vídeos reais da MINDS-Libras no app inteiro: MediaPipe web → pré-processamento
 * TypeScript → onnxruntime-web. Compara com a previsão do Python nos mesmos
 * vídeos (ml/sinalsaude_ml/predict_samples.py). Os vídeos ficam fora do projeto:
 * sem eles (ou sem modelo treinado), o teste é pulado.
 *
 * Rodar só este teste:  npx playwright test tests/e2e/signs-real.spec.ts --project=mobile
 */
const samples = process.env.SINALSAUDE_SAMPLES ?? 'E:/sinalsaude-data/minds-sample-webm'
const predictionsPath = join(samples, 'python_predictions.json')
const ready =
  existsSync(predictionsPath) && existsSync(join(process.cwd(), 'public/models/libras_signs.onnx'))

type PythonPrediction = { truth: string; answer: string | null; best: string; confidence: number }

test('vídeos reais: app no navegador = Python', async ({ page }, testInfo) => {
  test.skip(!ready, `sem vídeos de amostra ou modelo (${samples})`)
  test.skip(testInfo.project.name !== 'mobile', 'roda só no perfil de celular')
  test.setTimeout(60 * 60_000)

  const python = JSON.parse(readFileSync(predictionsPath, 'utf8')) as Record<
    string,
    PythonPrediction
  >
  const videos = readdirSync(samples).filter((name) => name.endsWith('.webm'))
  await page.goto('/sinais')
  const results: Record<string, { truth: string; app: string | null; python: string | null }> = {}

  for (const name of videos) {
    await page.getByLabel('Escolher vídeo').setInputFiles(join(samples, name))
    const result = page.getByTestId('sign-result')
    // O resultado do vídeo anterior some ao escolher o próximo; espera o novo.
    await expect(result).toBeHidden()
    await expect(result).toBeVisible({ timeout: 10 * 60_000 })
    const text = (await result.textContent())?.trim() ?? ''
    const app = /^Não (reconheci|tenho certeza)/.test(text) ? null : text
    results[name] = { truth: python[name]!.truth, app, python: python[name]!.answer }
  }

  const names = Object.keys(results)
  const agree = names.filter((n) => results[n]!.app === results[n]!.python).length
  const correct = names.filter((n) => results[n]!.app === results[n]!.truth).length
  const summary = {
    videos: names.length,
    agreement_app_python: agree / names.length,
    accuracy_app: correct / names.length,
    results,
  }
  mkdirSync('test-results', { recursive: true })
  writeFileSync('test-results/real-videos.json', JSON.stringify(summary, null, 1))
  testInfo.annotations.push({ type: 'resultado', description: JSON.stringify(summary) })

  expect(names.length).toBe(videos.length)
  // O app tem que chegar à mesma resposta do Python na grande maioria dos vídeos.
  expect(summary.agreement_app_python).toBeGreaterThanOrEqual(0.8)
})
