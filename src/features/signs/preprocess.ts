/*
 * Pré-processamento dos pontos para o modelo de sinais.
 *
 * ATENÇÃO: este arquivo tem uma cópia em Python (ml/sinalsaude_ml/preprocess.py).
 * Os dois precisam dar o MESMO resultado: o teste de paridade
 * (preprocess.parity.test.ts e ml/tests/test_preprocess.py) compara os dois com
 * os arquivos em tests/fixtures/preprocess/. Mudou aqui, mude lá e gere de novo.
 *
 * Para cada quadro:
 * 1. x vira proporcional à imagem (x × largura/altura), para vídeos 16:9 e
 *    câmeras 4:3 terem a mesma geometria.
 * 2. Centro = meio dos ombros; escala = distância entre os ombros. Todos os
 *    pontos viram (ponto − centro) / escala. Sem ombros no quadro, usa os do
 *    último quadro que tinha.
 * 3. Mão não detectada: zeros e um indicador 0 (mão presente: 1).
 * Depois, a sequência é reamostrada para FRAMES quadros (interpolação linear).
 *
 * Versão 2 (rosto), para sinais feitos na testa, na boca, na bochecha…: antes das
 * 2 flags entram olhos, orelhas e cantos da boca (no sistema dos ombros) e, de
 * cada mão, punho e pontas do polegar, indicador e médio em relação ao NARIZ, na
 * escala do rosto (distância entre as orelhas), limitados a ±FACE_CLIP.
 */
import type { FramePoints, Point } from './quality'

/** Versão do modelo publicado. O app entende também a FACE_VERSION. */
export const PREPROCESS_VERSION = 1
export const FACE_VERSION = 2
export const FRAMES = 40
/** Pontos do corpo usados: nariz, ombros, cotovelos e punhos (MediaPipe Pose). */
export const POSE_POINTS = [0, 11, 12, 13, 14, 15, 16] as const
export const HAND_POINTS = 21
/** 7 do corpo + 21 de cada mão, com x e y, + 2 indicadores de mão presente. */
export const FEATURES = (POSE_POINTS.length + 2 * HAND_POINTS) * 2 + 2

/** Versão 2: olho esq./dir., orelha esq./dir., boca esq./dir. */
export const FACE_POINTS = [2, 5, 7, 8, 9, 10] as const
/** Versão 2: punho, polegar, indicador e médio, em relação ao nariz. */
export const NEAR_FACE_POINTS = [0, 4, 8, 12] as const
const FACE_CLIP = 3
const NOSE = 0
const LEFT_EAR = 7
const RIGHT_EAR = 8
const MIN_FACE_VISIBILITY = 0.5

/** Números por quadro em cada versão do pré-processamento (null: versão desconhecida). */
export function featuresFor(version: number): number | null {
  if (version === PREPROCESS_VERSION) return FEATURES
  if (version === FACE_VERSION)
    return FEATURES + FACE_POINTS.length * 2 + 2 * NEAR_FACE_POINTS.length * 2
  return null
}

const LEFT_SHOULDER = 11
const RIGHT_SHOULDER = 12
const MIN_SHOULDER_VISIBILITY = 0.5

export type ShoulderFrame = { center: [number, number]; scale: number } | null

export function shoulderFrame(pose: Point[] | null, aspect: number): ShoulderFrame {
  const left = pose?.[LEFT_SHOULDER]
  const right = pose?.[RIGHT_SHOULDER]
  if (!left || !right) return null
  if (left.visibility < MIN_SHOULDER_VISIBILITY || right.visibility < MIN_SHOULDER_VISIBILITY)
    return null
  const lx = left.x * aspect
  const rx = right.x * aspect
  const scale = Math.hypot(lx - rx, left.y - right.y)
  if (!(scale > 1e-6)) return null
  return { center: [(lx + rx) / 2, (left.y + right.y) / 2], scale }
}

/** Centro = nariz; escala = distância entre as orelhas (com a proporção da imagem). */
function faceFrame(pose: Point[] | null, aspect: number): ShoulderFrame {
  const nose = pose?.[NOSE]
  const left = pose?.[LEFT_EAR]
  const right = pose?.[RIGHT_EAR]
  if (!nose || !left || !right) return null
  if (Math.min(nose.visibility, left.visibility, right.visibility) < MIN_FACE_VISIBILITY)
    return null
  const scale = Math.hypot((left.x - right.x) * aspect, left.y - right.y)
  if (!(scale > 1e-6)) return null
  return { center: [nose.x * aspect, nose.y], scale }
}

const clip = (value: number) => Math.max(-FACE_CLIP, Math.min(FACE_CLIP, value))

/** Bloco extra da versão 2 (sem rosto conhecido ou sem a mão: zeros). */
function faceFeatures(
  frame: FramePoints,
  aspect: number,
  reference: ShoulderFrame,
  face: ShoulderFrame,
): number[] {
  const { center, scale } = reference!
  const out: number[] = []
  for (const index of FACE_POINTS) {
    const p = frame.pose?.[index]
    if (p) out.push((p.x * aspect - center[0]) / scale, (p.y - center[1]) / scale)
    else out.push(0, 0)
  }
  for (const hand of [frame.leftHand, frame.rightHand]) {
    for (const i of NEAR_FACE_POINTS) {
      const p = hand?.[i]
      if (!p || !face) out.push(0, 0)
      else
        out.push(
          clip((p.x * aspect - face.center[0]) / face.scale),
          clip((p.y - face.center[1]) / face.scale),
        )
    }
  }
  return out
}

/** Vetor de um quadro (FEATURES números), ou null se nunca houve ombros. */
export function frameFeatures(
  frame: FramePoints,
  aspect: number,
  reference: ShoulderFrame,
): number[] {
  if (!reference) throw new Error('sem referência dos ombros')
  const { center, scale } = reference
  const out: number[] = []
  const push = (p: Point | undefined) => {
    if (!p) {
      out.push(0, 0)
      return
    }
    out.push((p.x * aspect - center[0]) / scale, (p.y - center[1]) / scale)
  }
  for (const index of POSE_POINTS) push(frame.pose?.[index])
  for (const hand of [frame.leftHand, frame.rightHand]) {
    for (let i = 0; i < HAND_POINTS; i++) {
      if (hand) push(hand[i])
      else out.push(0, 0)
    }
  }
  out.push(frame.leftHand ? 1 : 0, frame.rightHand ? 1 : 0)
  return out
}

/** Reamostra uma sequência de vetores para `target` quadros, por interpolação linear. */
export function resample(sequence: number[][], target = FRAMES): number[][] {
  if (sequence.length === 0) return []
  if (sequence.length === 1) return Array.from({ length: target }, () => [...sequence[0]!])
  const out: number[][] = []
  for (let t = 0; t < target; t++) {
    const position = (t * (sequence.length - 1)) / (target - 1)
    const i = Math.floor(position)
    const j = Math.min(i + 1, sequence.length - 1)
    const w = position - i
    const a = sequence[i]!
    const b = sequence[j]!
    out.push(a.map((value, k) => value * (1 - w) + b[k]! * w))
  }
  return out
}

/**
 * Sequência de quadros → matriz FRAMES × FEATURES para o modelo.
 * Quadros antes do primeiro com ombros são descartados.
 * Retorna null se nenhum quadro tiver ombros.
 */
export function preprocessSequence(
  frames: FramePoints[],
  aspect: number,
  target = FRAMES,
  version = PREPROCESS_VERSION,
): number[][] | null {
  if (featuresFor(version) === null) throw new Error(`pré-processamento desconhecido: ${version}`)
  let reference: ShoulderFrame = null
  let face: ShoulderFrame = null
  const vectors: number[][] = []
  for (const frame of frames) {
    reference = shoulderFrame(frame.pose, aspect) ?? reference
    face = faceFrame(frame.pose, aspect) ?? face
    if (!reference) continue
    const vector = frameFeatures(frame, aspect, reference)
    // O bloco do rosto vai antes das 2 flags de mão.
    if (version === FACE_VERSION)
      vector.splice(-2, 0, ...faceFeatures(frame, aspect, reference, face))
    vectors.push(vector)
  }
  if (vectors.length === 0) return null
  return resample(vectors, target)
}
