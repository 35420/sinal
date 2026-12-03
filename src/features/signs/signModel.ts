import { FRAMES, featuresFor } from './preprocess'
import { softmax, type SignModelMeta } from './decision'

/**
 * Pasta do modelo, servida pelo próprio app. Normal: /models/ (MINDS-Libras).
 * APK de teste: `npm run build:teste` usa /models/teste/, com os sinais de saúde
 * (ver docs/SIGN_RECOGNITION.md, "App de teste").
 */
const MODEL_DIR = (import.meta.env['VITE_SIGN_MODEL_DIR'] as string | undefined) ?? '/models/'
/**
 * Endereço de um arquivo de modelo, com a versão (resumo do conteúdo, vite.config.ts).
 * O service worker guarda os modelos para uso offline e não confere se mudaram: com a
 * versão no endereço, um modelo novo é baixado, e quem está offline segue com o antigo.
 */
export const modelUrl = (file: string) => `${MODEL_DIR}${file}?v=${__SIGN_MODEL_VERSION__}`
export const SIGN_MODEL_PATH = modelUrl('libras_signs.onnx')
export const SIGN_META_PATH = modelUrl('libras_signs.json')
/** ONNX Runtime WASM, copiado do npm no build (sem CDN). */
export const ORT_WASM_PATH = '/onnxruntime/'

export type SignModel = {
  meta: SignModelMeta
  /** Probabilidades de cada sinal para uma sequência FRAMES × FEATURES. */
  classify: (sequence: number[][]) => Promise<number[]>
}

export class ModelUnavailableError extends Error {}

/** Abre um modelo ONNX no processador, com o WASM servido pelo próprio app. */
export async function createSession(path: string) {
  const ort = await import('onnxruntime-web/wasm')
  ort.env.wasm.wasmPaths = ORT_WASM_PATH
  ort.env.wasm.numThreads = 1 // sem threads: não exige isolamento entre origens (COOP/COEP)
  ort.env.wasm.proxy = false
  const session = await ort.InferenceSession.create(path, { executionProviders: ['wasm'] })
  return { ort, session }
}

let loading: Promise<SignModel> | null = null

async function create(): Promise<SignModel> {
  const response = await fetch(SIGN_META_PATH)
  if (!response.ok) throw new ModelUnavailableError('modelo de sinais ainda não foi treinado')
  const meta = (await response.json()) as SignModelMeta
  // O modelo só serve se foi treinado com um pré-processamento que o app conhece
  // (1: corpo e mãos; 2: + rosto).
  const features = featuresFor(meta.preprocessVersion)
  if (features === null || meta.frames !== FRAMES || meta.features !== features) {
    throw new ModelUnavailableError('modelo de sinais incompatível com este app')
  }
  const { ort, session } = await createSession(SIGN_MODEL_PATH)
  // Um buffer só, reaproveitado (sem alocar a cada sinal).
  const data = new Float32Array(FRAMES * features)
  const run = async () => {
    const input = new ort.Tensor('float32', data, [1, FRAMES, features])
    const output = await session.run({ sequence: input })
    return softmax(output['logits']!.data as Float32Array)
  }
  // "Aquece": a primeira análise é bem mais lenta (o WASM prepara tudo). Feita
  // agora, com zeros, o primeiro sinal de verdade já sai rápido.
  await run().catch(() => undefined)
  return {
    meta,
    classify: (sequence) => {
      data.fill(0)
      sequence.forEach((row, t) => data.set(row, t * features))
      return run()
    },
  }
}

export function loadSignModel(): Promise<SignModel> {
  loading ??= create()
  loading.catch(() => {
    loading = null
  })
  return loading
}
