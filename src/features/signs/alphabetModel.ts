import { softmax } from './decision'
import type { LetterMotion } from './letterMotion'
import { createSession, modelUrl } from './signModel'
import type { AlphabetMeta, Hand } from './spelling'

export type AlphabetModel = {
  meta: AlphabetMeta
  /** Modelos das letras com movimento, ou null se esta versão não os tem. */
  motion: LetterMotion | null
  /** Probabilidades de cada letra para uma mão (21 pontos). */
  classify: (hand: Hand) => Promise<number[]>
}

const POINTS = 21

async function loadMotion(): Promise<LetterMotion | null> {
  try {
    const response = await fetch(modelUrl('libras_letter_motion.json'))
    return response.ok ? ((await response.json()) as LetterMotion) : null
  } catch {
    return null // sem eles, as letras com movimento continuam só por toque
  }
}

/**
 * Modelo das letras paradas do alfabeto manual (ml/sinalsaude_ml/alphabet_train.py).
 * Toda a normalização da mão está dentro do modelo: aqui só vão os pontos.
 */
export async function loadAlphabetModel(): Promise<AlphabetModel> {
  const response = await fetch(modelUrl('libras_alphabet.json'))
  if (!response.ok) throw new Error('sem modelo do alfabeto nesta versão')
  const meta = (await response.json()) as AlphabetMeta
  const [{ ort, session }, motion] = await Promise.all([
    createSession(modelUrl('libras_alphabet.onnx')),
    loadMotion(),
  ])
  const run = async (data: Float32Array) => {
    const output = await session.run({ hand: new ort.Tensor('float32', data, [1, POINTS, 2]) })
    return softmax(output['logits']!.data as Float32Array)
  }
  // "Aquece", como o modelo de sinais: a primeira letra já sai rápido.
  await run(new Float32Array(POINTS * 2)).catch(() => undefined)
  return { meta, motion, classify: (hand) => run(Float32Array.from(hand.flat())) }
}
