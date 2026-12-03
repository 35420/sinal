import { describe, expect, it } from 'vitest'
import { GUIDED_SIGNS, guidedStep, REPETITIONS } from './guided'

const times = (sign: string, n: number) => Array.from({ length: n }, () => sign)

describe('gravação guiada', () => {
  const signs = ['Dor', 'Febre', 'Tosse']

  it('começa pelo primeiro sinal e conta as repetições', () => {
    expect(guidedStep(signs, [], [])).toEqual({ sign: 'Dor', index: 0, done: 0, completed: 0 })
    expect(guidedStep(signs, times('Dor', 2), [])).toMatchObject({ sign: 'Dor', done: 2 })
  })

  it('passa para o próximo quando completa as repetições', () => {
    expect(guidedStep(signs, times('Dor', REPETITIONS), [])).toEqual({
      sign: 'Febre',
      index: 1,
      done: 0,
      completed: 1,
    })
  })

  it('pula o que a pessoa não sabe, e o pulado não conta como completo', () => {
    expect(guidedStep(signs, [], ['Dor'])).toMatchObject({ sign: 'Febre', completed: 0 })
  })

  it('continua de onde parou, mesmo com sinais gravados fora de ordem', () => {
    const recorded = [...times('Febre', REPETITIONS), ...times('Dor', REPETITIONS)]
    expect(guidedStep(signs, recorded, [])).toMatchObject({ sign: 'Tosse', completed: 2 })
  })

  it('terminou quando não sobra nenhum', () => {
    expect(guidedStep(signs, times('Dor', 9), ['Febre', 'Tosse'])).toMatchObject({
      sign: null,
      completed: 1,
    })
  })

  it('a lista não repete sinais', () => {
    expect(new Set(GUIDED_SIGNS).size).toBe(GUIDED_SIGNS.length)
  })
})
