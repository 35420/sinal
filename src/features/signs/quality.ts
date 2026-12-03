/*
 * Qualidade da imagem para reconhecer sinais: luz, corpo e mãos.
 * Funções puras (sem câmera), para poder testar.
 */

/** Ponto normalizado do MediaPipe: x e y de 0 a 1 na imagem. */
export type Point = { x: number; y: number; z: number; visibility: number }

/** Pontos de um quadro, já copiados do resultado do MediaPipe. */
export type FramePoints = {
  pose: Point[] | null
  leftHand: Point[] | null
  rightHand: Point[] | null
}

export type QualityIssue = 'dark' | 'no_body' | 'no_hands' | 'hands_edge'

export const qualityMessages: Record<QualityIssue | 'ok', string> = {
  dark: 'Pouca luz. Procure um lugar mais claro ou acenda a luz.',
  no_body: 'Fique de frente para a câmera, com os ombros aparecendo.',
  no_hands: 'Mostre as mãos para a câmera.',
  hands_edge: 'As mãos estão saindo da imagem. Afaste o celular um pouco.',
  ok: 'Tudo certo: corpo e mãos aparecendo.',
}

/** Abaixo disso (0–255), a imagem está escura demais para achar as mãos. */
export const LOW_LIGHT = 50
/** Margem da borda da imagem (fração) a partir da qual a mão "está saindo". */
export const EDGE_MARGIN = 0.02

/** Ombros no MediaPipe Pose: 11 (esquerdo) e 12 (direito). */
export const LEFT_SHOULDER = 11
export const RIGHT_SHOULDER = 12

/** Brilho médio (0–255) de uma imagem RGBA, com pesos de luminância (Rec. 601). */
export function meanLuma(rgba: Uint8ClampedArray): number {
  let sum = 0
  let pixels = 0
  for (let i = 0; i + 2 < rgba.length; i += 4) {
    sum += 0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!
    pixels++
  }
  return pixels === 0 ? 0 : sum / pixels
}

const inside = (p: Point) =>
  p.x >= EDGE_MARGIN && p.x <= 1 - EDGE_MARGIN && p.y >= EDGE_MARGIN && p.y <= 1 - EDGE_MARGIN

/** Corpo visível: os dois ombros detectados, com confiança, dentro da imagem. */
export function bodyVisible(pose: Point[] | null): boolean {
  if (!pose) return false
  return [LEFT_SHOULDER, RIGHT_SHOULDER].every((i) => {
    const p = pose[i]
    return p !== undefined && (p.visibility ?? 1) >= 0.5 && inside(p)
  })
}

export function handsStatus(frame: FramePoints): 'none' | 'edge' | 'ok' {
  const hands = [frame.leftHand, frame.rightHand].filter((h): h is Point[] => !!h && h.length > 0)
  if (hands.length === 0) return 'none'
  return hands.some((hand) => hand.some((p) => !inside(p))) ? 'edge' : 'ok'
}

type Sample = { luma: number | null; body: boolean; hands: 'none' | 'edge' | 'ok' }

/**
 * Junta os últimos quadros antes de avisar, para o aviso não piscar a cada
 * quadro. Um problema só aparece se acontecer na maior parte da janela.
 */
export class QualityTracker {
  private samples: Sample[] = []
  private lastLuma: number | null = null

  constructor(private readonly windowSize = 15) {}

  /** luma: brilho medido neste quadro, ou null quando não foi medido. */
  push(frame: FramePoints, luma: number | null = null): QualityIssue[] {
    if (luma !== null) this.lastLuma = luma
    this.samples.push({ luma, body: bodyVisible(frame.pose), hands: handsStatus(frame) })
    if (this.samples.length > this.windowSize) this.samples.shift()
    return this.issues()
  }

  issues(): QualityIssue[] {
    const n = this.samples.length
    if (n === 0) return []
    const share = (test: (s: Sample) => boolean) => this.samples.filter(test).length / n
    const issues: QualityIssue[] = []
    if (this.lastLuma !== null && this.lastLuma < LOW_LIGHT) issues.push('dark')
    if (share((s) => !s.body) > 0.6) issues.push('no_body')
    if (share((s) => s.hands === 'none') > 0.6) issues.push('no_hands')
    else if (share((s) => s.hands === 'edge') > 0.4) issues.push('hands_edge')
    return issues
  }
}
