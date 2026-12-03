import { describeHand, type Hand, type Reading } from './spelling'

/*
 * Letras com movimento (H, J, K, X, Z): compara o caminho que a mão fez com um modelo de
 * cada letra. A conta é a mesma de ml/sinalsaude_ml/letter_motion.py (uma fixture confere).
 * Os modelos vêm de UMA pessoa: por isso só serve para SUGERIR, nunca para escolher.
 */
export type LetterMotion = {
  /** Custo abaixo do qual vale sugerir. */
  threshold: number
  /** Quanto do passado comparar. */
  windowMs: number
  letters: Record<string, Hand[]>
}

const SHAPE_WEIGHT = 1 / Math.sqrt(42)
const MOVE_WEIGHT = 0.5
const DEPTH_WEIGHT = 0.5

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

/** Por quadro: forma da mão (42), onde o punho está em relação ao fim (2), distância (1). */
function features(hands: readonly Hand[], side: 1 | -1 = 1): number[][] {
  const poses = hands.map(describeHand)
  const size = median(poses.map((pose) => pose.size))
  const end = poses.at(-1)!
  return poses.map((pose) => [
    ...pose.shape.flatMap(([x, y]) => [side * x * SHAPE_WEIGHT, y * SHAPE_WEIGHT]),
    ((side * (pose.wrist[0] - end.wrist[0])) / size) * MOVE_WEIGHT,
    ((pose.wrist[1] - end.wrist[1]) / size) * MOVE_WEIGHT,
    Math.log(pose.size / end.size) * DEPTH_WEIGHT,
  ])
}

/** Distância média no melhor alinhamento (DTW). O começo do que foi visto pode sobrar. */
function alignmentCost(seen: number[][], model: number[][]): number {
  type Cell = { total: number; steps: number }
  const start: Cell = { total: 0, steps: 0 }
  const never: Cell = { total: Infinity, steps: 0 }
  let previous: Cell[] = [start, ...model.map(() => never)]
  for (const row of seen) {
    const current: Cell[] = [start]
    model.forEach((target, j) => {
      let before = previous[j]!
      if (previous[j + 1]!.total < before.total) before = previous[j + 1]!
      if (current[j]!.total < before.total) before = current[j]!
      let sum = 0
      for (let k = 0; k < target.length; k++) sum += (row[k]! - target[k]!) ** 2
      current.push({ total: before.total + Math.sqrt(sum), steps: before.steps + 1 })
    })
    previous = current
  }
  const last = previous.at(-1)!
  return last.total / last.steps
}

/** Quanto o caminho da mão difere do modelo de cada letra (0 = igual; vale para as duas mãos). */
export function motionCosts(
  hands: readonly Hand[],
  letters: LetterMotion['letters'],
): Record<string, number> {
  if (hands.length === 0) return {}
  const sides = [features(hands), features(hands, -1)]
  return Object.fromEntries(
    Object.entries(letters).map(([letter, model]) => {
      const target = features(model)
      return [letter, Math.min(...sides.map((seen) => alignmentCost(seen, target)))]
    }),
  )
}

/** Acrescenta às opções a letra cujo movimento parece com o que a mão fez. */
export function suggestMotion(
  reading: Reading,
  hands: readonly Hand[],
  motion: LetterMotion | null,
): Reading {
  if (!motion) return reading
  const costs = motionCosts(hands, motion.letters)
  const [best] = Object.entries(costs).sort(([, a], [, b]) => a - b)
  if (!best || best[1] >= motion.threshold) return reading
  const letter = best[0]
  return {
    ...reading,
    options: [letter, ...reading.options.filter((option) => option !== letter)],
    motion: letter,
  }
}
