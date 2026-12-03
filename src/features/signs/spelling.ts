import { topCandidates } from './decision'
import { shoulderFrame } from './preprocess'
import type { FramePoints, Point } from './quality'
import { ARM_DOWN } from './segmenter'

/*
 * Soletrar (datilologia): a pessoa faz a letra e segura parada um instante.
 * Funções puras, sem câmera. Os limites vieram do tremor de mãos paradas e em
 * movimento nos vídeos da MINDS (docs/SIGN_RECOGNITION.md, "Alfabeto").
 */

/** 21 pontos da mão: [x × proporção da imagem, y]. O modelo faz o resto da conta. */
export type Hand = readonly (readonly [number, number])[]

export type AlphabetMeta = {
  labels: string[]
  /** Classe única para H, J, K, X e Z: o modelo só conhece letras paradas. */
  movingLabel: string
  movingLetters: string[]
  threshold: number
  accuracyUnseenPeople: number
  dataset: string
}

/** Tempo com a mão parada para a letra valer. */
export const HOLD_MS = 450
const MIN_SAMPLES = 4
/** Quanto a mão pode mudar (em tamanhos de mão) e ainda ser "parada". */
const STILL_SHAPE = 0.08
const STILL_MOVE = 0.35
/** Depois de uma letra, precisa mudar isto (ou tirar a mão) para ler outra. */
const NEW_SHAPE = 0.12
const NEW_MOVE = 0.8
const LOST_MS = 300
/** Caminho da mão que fica guardado, para as letras com movimento. */
const PATH_MS = 4000

/** A mão levantada (a mais alta, se forem as duas), ou null. Mão abaixada não soletra. */
export function raisedHand(frame: FramePoints, aspect: number): Hand | null {
  const shoulders = shoulderFrame(frame.pose, aspect)
  let best: Point[] | null = null
  for (const hand of [frame.leftHand, frame.rightHand]) {
    if (!hand || hand.length !== 21) continue
    const wristY = hand[0]!.y
    if (shoulders && (wristY - shoulders.center[1]) / shoulders.scale >= ARM_DOWN) continue
    if (!best || wristY < best[0]!.y) best = hand
  }
  return best && best.map((p) => [p.x * aspect, p.y] as const)
}

export type HandPose = { wrist: readonly [number, number]; size: number; shape: Hand }

export function describeHand(hand: Hand): HandPose {
  const wrist = hand[0]!
  const reach = hand.map(([x, y]) => Math.hypot(x - wrist[0], y - wrist[1]))
  const palm = (reach[5]! + reach[9]! + reach[13]! + reach[17]!) / 4
  const size = Math.max(palm, 0.4 * Math.max(...reach), 1e-6)
  return {
    wrist,
    size,
    shape: hand.map(([x, y]) => [(x - wrist[0]) / size, (y - wrist[1]) / size] as const),
  }
}

/** Mudança média de cada coordenada, em tamanhos de mão. */
function shapeChange(a: HandPose, b: HandPose): number {
  let sum = 0
  a.shape.forEach(([x, y], i) => {
    sum += Math.abs(x - b.shape[i]![0]) + Math.abs(y - b.shape[i]![1])
  })
  return sum / (a.shape.length * 2)
}

const distance = (a: HandPose, b: HandPose) =>
  Math.hypot(a.wrist[0] - b.wrist[0], a.wrist[1] - b.wrist[1]) / a.size

/** Percebe quando a mão ficou parada numa letra, e devolve cada letra uma vez só. */
export class LetterHold {
  private reference: HandPose | null = null
  private since = 0
  private samples: HandPose[] = []
  /** Última letra lida; enquanto a mão não sair dela, nada de novo é lido. */
  private last: HandPose | null = null
  private lostSince: number | null = null
  private path: { hand: Hand; at: number }[] = []

  /** Recebe a mão do quadro (ou null). Devolve a mão média quando uma letra foi segurada. */
  push(hand: Hand | null, now: number): Hand | null {
    if (!hand) {
      this.lostSince ??= now
      if (now - this.lostSince >= LOST_MS) this.reset()
      return null
    }
    this.lostSince = null
    this.path.push({ hand, at: now })
    while (now - this.path[0]!.at > PATH_MS) this.path.shift()
    const pose = describeHand(hand)
    if (
      this.last &&
      (shapeChange(this.last, pose) > NEW_SHAPE || distance(this.last, pose) > NEW_MOVE)
    )
      this.last = null
    const still =
      this.reference !== null &&
      shapeChange(this.reference, pose) <= STILL_SHAPE &&
      distance(this.reference, pose) <= STILL_MOVE
    if (!still) {
      this.reference = pose
      this.since = now
      this.samples = [pose]
      return null
    }
    if (this.last) return null // a mesma letra, ainda segurando
    this.samples.push(pose)
    if (now - this.since < HOLD_MS || this.samples.length < MIN_SAMPLES) return null
    const samples = this.samples
    this.last = pose
    this.samples = []
    // Média dos quadros parados: tira o tremor.
    return pose.shape.map((_, i) => {
      let x = 0
      let y = 0
      for (const sample of samples) {
        x += sample.shape[i]![0]
        y += sample.shape[i]![1]
      }
      return [x / samples.length, y / samples.length] as const
    })
  }

  /** O caminho que a mão fez nos últimos `ms` ANTES de parar (termina onde ela parou). */
  movement(ms: number): Hand[] {
    return this.path
      .filter(({ at }) => at <= this.since && this.since - at <= ms)
      .map(({ hand }) => hand)
  }

  reset(): void {
    this.path = []
    this.reference = null
    this.samples = []
    this.last = null
    this.lostSince = null
  }
}

type ReadingExtra = {
  /** Outras letras possíveis, para a pessoa tocar. */
  options: string[]
  /** Letra com movimento que a mão parece ter feito (a primeira das `options`). Só sugestão. */
  motion?: string
}

/** 'letter': já entrou na palavra. Nos outros casos, só entra se a pessoa tocar. */
export type Reading = ReadingExtra &
  ({ kind: 'letter'; letter: string } | { kind: 'unsure' } | { kind: 'moving' })

export function readLetter(probabilities: number[], meta: AlphabetMeta): Reading {
  const moving = probabilities[meta.labels.indexOf(meta.movingLabel)] ?? 0
  const [best, ...others] = topCandidates(
    probabilities,
    { labels: meta.labels, noneLabel: meta.movingLabel },
    3,
  )
  if (!best || moving > best.confidence) return { kind: 'moving', options: meta.movingLetters }
  const options = others.map((c) => c.label)
  return best.confidence >= meta.threshold
    ? { kind: 'letter', letter: best.label, options }
    : { kind: 'unsure', options: [best.label, ...options] }
}

/** M, A, R, I, A → "M-A-R-I-A" (convenção para palavra soletrada em Libras). */
export const spelledLabel = (letters: string[]) => letters.join('-')

/** "M-A-R-I-A" → "MARIA"; qualquer outro sinal → null. */
export function spelledWord(label: string): string | null {
  return /^\p{Lu}(-\p{Lu})*$/u.test(label) ? label.replaceAll('-', '') : null
}
