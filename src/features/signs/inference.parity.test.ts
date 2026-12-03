// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { softmax } from './decision'
import { FEATURES, FRAMES } from './preprocess'

/*
 * Inferência: app (onnxruntime-web, o mesmo do navegador) = treino (Python).
 * O arquivo de casos é gerado por ml/sinalsaude_ml/export.py junto com o modelo.
 * Sem modelo treinado ainda, o teste é pulado (e diz por quê).
 */
const root = process.cwd()
const modelPath = join(root, 'public/models/libras_signs.onnx')
const casesPath = join(root, 'tests/fixtures/inference/cases.json')
const ready = existsSync(modelPath) && existsSync(casesPath)

// O alfabeto só existe na versão de teste (public/models/teste/).
const alphabetPath = join(root, 'public/models/teste/libras_alphabet.onnx')

describe.skipIf(!existsSync(alphabetPath))('alfabeto: app = treino (Python)', () => {
  it('mesmas probabilidades para as mesmas mãos', async () => {
    const ort = await import('onnxruntime-web/wasm')
    ort.env.wasm.wasmPaths = pathToFileURL(join(root, 'node_modules/onnxruntime-web/dist/')).href
    ort.env.wasm.numThreads = 1
    const session = await ort.InferenceSession.create(readFileSync(alphabetPath))
    const cases = JSON.parse(
      readFileSync(join(root, 'tests/fixtures/inference/alphabet_cases.json'), 'utf8'),
    ) as { hands: [number, number][][]; probabilities: number[][] }
    let maxDiff = 0
    for (const [i, hand] of cases.hands.entries()) {
      const tensor = new ort.Tensor('float32', Float32Array.from(hand.flat()), [1, 21, 2])
      const output = await session.run({ hand: tensor })
      softmax(output['logits']!.data as Float32Array).forEach((p, k) => {
        maxDiff = Math.max(maxDiff, Math.abs(p - cases.probabilities[i]![k]!))
      })
    }
    expect(maxDiff).toBeLessThan(1e-3)
  })
})

describe.skipIf(!ready)('inferência: onnxruntime-web = onnxruntime (Python)', () => {
  it('mesmas probabilidades para as mesmas entradas', async () => {
    const ort = await import('onnxruntime-web/wasm')
    ort.env.wasm.wasmPaths = pathToFileURL(join(root, 'node_modules/onnxruntime-web/dist/')).href
    ort.env.wasm.numThreads = 1
    const session = await ort.InferenceSession.create(readFileSync(modelPath))
    const cases = JSON.parse(readFileSync(casesPath, 'utf8')) as {
      inputs: number[][][]
      probabilities: number[][]
    }
    let maxDiff = 0
    for (const [i, input] of cases.inputs.entries()) {
      const data = new Float32Array(FRAMES * FEATURES)
      input.forEach((row, t) => data.set(row, t * FEATURES))
      const output = await session.run({
        sequence: new ort.Tensor('float32', data, [1, FRAMES, FEATURES]),
      })
      const probs = softmax(output['logits']!.data as Float32Array)
      probs.forEach((p, k) => {
        maxDiff = Math.max(maxDiff, Math.abs(p - cases.probabilities[i]![k]!))
      })
    }
    expect(maxDiff).toBeLessThan(1e-4)
  })
})
