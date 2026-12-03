import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { motionCosts, suggestMotion, type LetterMotion } from './letterMotion'
import type { Hand, Reading } from './spelling'

const fixture = JSON.parse(
  readFileSync(join(process.cwd(), 'tests/fixtures/inference/letter_motion_cases.json'), 'utf8'),
) as {
  letters: Record<string, Hand[]>
  cases: { hands: Hand[]; costs: Record<string, number> }[]
}

describe('motionCosts', () => {
  it('dá o mesmo número que o Python (letter_motion.py)', () => {
    for (const { hands, costs } of fixture.cases) {
      const got = motionCosts(hands, fixture.letters)
      for (const [letter, cost] of Object.entries(costs)) expect(got[letter]).toBeCloseTo(cost, 6)
    }
  })

  it('o próprio movimento custa zero, com qualquer das mãos', () => {
    const model = fixture.letters['J']!
    expect(motionCosts(model, fixture.letters)['J']).toBeCloseTo(0, 6)
    const otherHand = model.map((hand) => hand.map(([x, y]) => [1 - x, y] as const))
    expect(motionCosts(otherHand, fixture.letters)['J']).toBeCloseTo(0, 6)
  })

  it('sem quadros não compara nada', () => {
    expect(motionCosts([], fixture.letters)).toEqual({})
  })
})

describe('suggestMotion', () => {
  const motion: LetterMotion = { threshold: 0.3, windowMs: 1500, letters: fixture.letters }
  const seen = fixture.letters['J']!
  const other = fixture.cases[0]!.hands

  it('nunca coloca a letra sozinho: a que entrou continua, e a sugerida vira opção', () => {
    const reading: Reading = { kind: 'letter', letter: 'I', options: ['Y', 'S'] }
    expect(suggestMotion(reading, seen, motion)).toEqual({
      kind: 'letter',
      letter: 'I',
      options: ['J', 'Y', 'S'],
      motion: 'J',
    })
  })

  it('sem certeza: a sugerida é a primeira opção', () => {
    const reading: Reading = { kind: 'unsure', options: ['D', 'G', 'L'] }
    expect(suggestMotion(reading, seen, motion)).toMatchObject({
      options: ['J', 'D', 'G', 'L'],
      motion: 'J',
    })
  })

  it('letra com movimento: todas continuam na lista, a mais parecida na frente', () => {
    const reading: Reading = { kind: 'moving', options: ['H', 'J', 'K'] }
    expect(suggestMotion(reading, seen, motion)).toEqual({
      kind: 'moving',
      options: ['J', 'H', 'K'],
      motion: 'J',
    })
  })

  it('movimento diferente dos modelos: não sugere nada', () => {
    const reading: Reading = { kind: 'letter', letter: 'A', options: ['S', 'E'] }
    expect(suggestMotion(reading, other, { ...motion, threshold: 0.01 })).toEqual(reading)
  })

  it('versão do app sem os modelos: a leitura não muda', () => {
    const reading: Reading = { kind: 'moving', options: ['H', 'J'] }
    expect(suggestMotion(reading, seen, null)).toBe(reading)
  })
})
