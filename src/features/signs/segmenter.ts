import { shoulderFrame, type ShoulderFrame } from './preprocess'
import type { FramePoints, Point } from './quality'

/*
 * Detecta sozinho o começo e o fim de um sinal (modo automático).
 * Começo: mão visível e levantada em START_FRAMES quadros seguidos.
 * Fim, o que vier primeiro:
 * - braços abaixados por DOWN_MS: a pessoa terminou (mesmo com a mão ainda na imagem);
 * - mãos paradas na altura da barriga por REST_MS: muita gente descansa as mãos ali.
 *   Parada no alto (peito, rosto) não conta: pode ser parte do sinal;
 * - mão sumida por LOST_MS com o braço levantado: o MediaPipe às vezes perde a mão
 *   no MEIO do sinal (movimento rápido, mão na frente do rosto), então espera mais;
 * - MAX_MS ou MAX_FRAMES no total.
 * Tudo por TEMPO, não por quadros: num celular lento a espera é a mesma.
 * Guarda PRE_ROLL quadros antes do começo (como nos vídeos do treino, que começam
 * um pouco antes do sinal). Mãos que só descansam não começam sinal. Menos de MIN_HAND_FRAMES quadros com mão: descartado.
 * Valores medidos nos vídeos da MINDS e do INES (docs/SIGN_RECOGNITION.md).
 */

export const START_FRAMES = 3
export const DOWN_MS = 250
export const LOST_MS = 800
export const END_MIN_FRAMES = 3
export const PRE_ROLL = 6
export const MIN_HAND_FRAMES = 4
export const MAX_FRAMES = 150 // ~5 s a 30 quadros por segundo
export const MAX_MS = 5000
/** Punho abaixo disto (em larguras de ombro, a partir dos ombros) = braço abaixado. */
export const ARM_DOWN = 1.2

/** Descanso: punhos abaixo desta altura, sem sair do lugar mais que REST_MOVE (em ombros). */
export const REST_HEIGHT = 0.8
export const REST_MOVE = 0.15
export const REST_MS = 800

/** Punhos no MediaPipe Pose: 15 (esquerdo) e 16 (direito). */
const POSE_WRISTS = [15, 16] as const
const HAND_WRIST = 0

const hasHand = (frame: FramePoints) => !!frame.leftHand || !!frame.rightHand

const insideImage = (p: Point) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1

/** Algum punho levantado (da mão detectada, ou do corpo se a mão não foi achada). */
function armUp(frame: FramePoints, shoulders: ShoulderFrame): boolean {
  if (!shoulders) return hasHand(frame) // sem ombros não dá para saber a altura
  const raised = (p: Point | undefined) =>
    !!p && (p.y - shoulders.center[1]) / shoulders.scale < ARM_DOWN
  if (raised(frame.leftHand?.[HAND_WRIST]) || raised(frame.rightHand?.[HAND_WRIST])) return true
  // O punho fora da imagem é só um palpite do MediaPipe (por exemplo, o braço que
  // segura o celular): não conta.
  return POSE_WRISTS.some((i) => {
    const p = frame.pose?.[i]
    return !!p && p.visibility >= 0.5 && insideImage(p) && raised(p)
  })
}

/** Onde está cada punho (esquerdo, direito), em larguras de ombro; null: não aparece. */
function wrists(frame: FramePoints, shoulders: NonNullable<ShoulderFrame>, aspect: number) {
  return [frame.leftHand, frame.rightHand].map((hand, side) => {
    const body = frame.pose?.[POSE_WRISTS[side]!]
    const p =
      hand?.[HAND_WRIST] ?? (body && body.visibility >= 0.5 && insideImage(body) ? body : null)
    return (
      p && {
        x: (p.x * aspect - shoulders.center[0]) / shoulders.scale,
        y: (p.y - shoulders.center[1]) / shoulders.scale,
      }
    )
  })
}

/** Percebe as mãos paradas embaixo (descansando na barriga ou no colo). */
class Rest {
  private anchor: ReturnType<typeof wrists> = [null, null]
  private since = 0
  /** Desde o último `begin`, alguma mão saiu do lugar ou esteve acima da barriga. */
  moved = false

  begin(): void {
    this.moved = false
  }

  update(now: number, places: ReturnType<typeof wrists>): boolean {
    const seen = places.filter((p) => p !== null)
    const low = seen.length > 0 && seen.every((p) => p.y > REST_HEIGHT)
    const moved = places.some((p, i) => {
      const from = this.anchor[i]
      return !!p && !!from && Math.hypot(p.x - from.x, p.y - from.y) > REST_MOVE
    })
    if (moved || !low) this.moved = true
    if (moved || !low) {
      this.anchor = places
      this.since = now
    } else {
      // Punho que só apareceu agora: passa a ser acompanhado.
      this.anchor = this.anchor.map((from, i) => from ?? places[i] ?? null)
    }
    return low && now - this.since >= REST_MS
  }
}

/** Há quanto tempo (e quantos quadros) uma condição vale sem parar. */
class Streak {
  private frames = 0
  private since = 0

  update(active: boolean, now: number): void {
    if (active && this.frames === 0) this.since = now
    this.frames = active ? this.frames + 1 : 0
  }

  lasted(ms: number, now: number): boolean {
    return this.frames >= END_MIN_FRAMES && now - this.since >= ms
  }

  reset(): void {
    this.frames = 0
  }
}

export class SignSegmenter {
  private history: FramePoints[] = []
  private recording: FramePoints[] | null = null
  private activeRun = 0
  private down = new Streak()
  private lost = new Streak()
  private rest = new Rest()
  private startedAt = 0
  private shoulders: ShoulderFrame = null

  get isRecording(): boolean {
    return this.recording !== null
  }

  /**
   * Recebe um quadro (`now`: hora do quadro em ms; `aspect`: largura / altura da
   * imagem). Devolve a sequência quando um sinal termina; senão, null.
   */
  push(frame: FramePoints, now = performance.now(), aspect = 4 / 3): FramePoints[] | null {
    this.shoulders = shoulderFrame(frame.pose, aspect) ?? this.shoulders
    const up = armUp(frame, this.shoulders)
    const resting = !!this.shoulders && this.rest.update(now, wrists(frame, this.shoulders, aspect))
    this.activeRun = up && hasHand(frame) && !resting ? this.activeRun + 1 : 0
    this.down.update(!up, now)
    this.lost.update(!hasHand(frame), now)

    if (!this.recording) {
      this.history.push(frame)
      if (this.history.length > PRE_ROLL + START_FRAMES) this.history.shift()
      if (this.activeRun >= START_FRAMES) {
        this.recording = [...this.history]
        this.history = []
        this.startedAt = now
        this.rest.begin()
      }
      return null
    }

    this.recording.push(frame)
    const ended =
      resting ||
      this.down.lasted(DOWN_MS, now) ||
      this.lost.lasted(LOST_MS, now) ||
      this.recording.length >= MAX_FRAMES ||
      now - this.startedAt >= MAX_MS
    if (!ended) return null
    const sequence = this.recording
    this.reset()
    if (resting && !this.rest.moved) return null // só estava com as mãos na barriga
    return sequence.filter(hasHand).length >= MIN_HAND_FRAMES ? sequence : null
  }

  reset(): void {
    this.history = []
    this.recording = null
    this.activeRun = 0
    this.down.reset()
    this.lost.reset()
  }
}
