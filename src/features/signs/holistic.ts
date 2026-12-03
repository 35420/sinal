import {
  FilesetResolver,
  HolisticLandmarker,
  type HolisticLandmarkerResult,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import type { FramePoints, Point } from './quality'

/** Tudo servido pelo próprio app (sem CDN): funciona offline e respeita a CSP. */
export const WASM_PATH = '/mediapipe/wasm'
export const MODEL_PATH = '/models/holistic_landmarker.task'

export type Delegate = 'GPU' | 'CPU'

let assets: Promise<{
  vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>
  model: Uint8Array
}> | null = null

/**
 * Baixa o WASM e o modelo (~14 MB) uma vez só e reaproveita. Antes, a câmera e
 * o teste com vídeo podiam baixar o mesmo arquivo ao mesmo tempo, e o cache do
 * navegador falhava (ERR_CACHE_WRITE_FAILURE).
 */
function loadAssets() {
  assets ??= Promise.all([
    FilesetResolver.forVisionTasks(WASM_PATH),
    fetch(MODEL_PATH).then(async (response) => {
      if (!response.ok) throw new Error(`modelo do MediaPipe: HTTP ${response.status}`)
      return new Uint8Array(await response.arrayBuffer())
    }),
  ]).then(([vision, model]) => ({ vision, model }))
  assets.catch(() => {
    assets = null // permite tentar de novo
  })
  return assets
}

export async function create(delegate: Delegate) {
  const { vision, model } = await loadAssets()
  const landmarker = await HolisticLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetBuffer: model, delegate },
    runningMode: 'VIDEO',
    outputFaceBlendshapes: false,
    outputPoseSegmentationMasks: false,
  })
  return { landmarker, delegate }
}

/**
 * MediaPipe novo e independente (para vídeos de arquivo: um por vídeo, como no
 * treino em Python, sem levar o acompanhamento de um vídeo para o outro).
 * Quem chama deve fechar com `landmarker.close()`.
 */
export function createHolistic(delegate: Delegate = 'GPU') {
  return delegate === 'GPU' ? create('GPU').catch(() => create('CPU')) : create('CPU')
}

/**
 * "Aquece" o MediaPipe: a primeira análise é a mais lenta (a placa de vídeo
 * prepara os cálculos). Fazendo isso com uma imagem vazia logo depois de
 * carregar, a câmera já começa respondendo rápido.
 */
export function warmUp(holistic: { landmarker: HolisticLandmarker; delegate: Delegate }) {
  try {
    // Imagem de 64 × 64 sem conteúdo: existe na tela e em segundo plano.
    holistic.landmarker.detectForVideo(new ImageData(64, 64), 0, () => undefined)
  } catch {
    // Só uma otimização: se falhar, a câmera funciona do mesmo jeito.
  }
  return holistic
}

const copy = (points: NormalizedLandmark[] | undefined): Point[] | null =>
  points && points.length > 0
    ? points.map((p) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility }))
    : null

/**
 * O resultado do MediaPipe só vale dentro do callback; aqui copiamos o que
 * interessa (corpo e mãos). O rosto não é usado nesta etapa.
 */
export function toFramePoints(result: HolisticLandmarkerResult): FramePoints {
  return {
    pose: copy(result.poseLandmarks[0]),
    leftHand: copy(result.leftHandLandmarks[0]),
    rightHand: copy(result.rightHandLandmarks[0]),
  }
}
