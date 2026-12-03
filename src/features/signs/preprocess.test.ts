import { describe, expect, it } from 'vitest'
import { FEATURES, FRAMES, frameFeatures, preprocessSequence, resample } from './preprocess'
import type { FramePoints, Point } from './quality'

const pt = (x: number, y: number, visibility = 1): Point => ({ x, y, z: 0, visibility })

/** Pose com ombros em x = cx ± half, y = 0.5 (coordenadas normalizadas). */
function pose(cx = 0.5, half = 0.1, visibility = 1): Point[] {
  const points = Array.from({ length: 33 }, () => pt(cx, 0.3))
  points[11] = pt(cx + half, 0.5, visibility)
  points[12] = pt(cx - half, 0.5, visibility)
  return points
}

const hand = (x: number, y: number) => Array.from({ length: 21 }, () => pt(x, y))
const frame = (partial: Partial<FramePoints>): FramePoints => ({
  pose: null,
  leftHand: null,
  rightHand: null,
  ...partial,
})

describe('frameFeatures', () => {
  it('tem o tamanho certo e marca a mão ausente', () => {
    const f = frame({ pose: pose(), rightHand: hand(0.5, 0.5) })
    const vector = preprocessSequence([f], 1, 1)![0]!
    expect(vector).toHaveLength(FEATURES)
    expect(vector.slice(-2)).toEqual([0, 1]) // sem mão esquerda, com mão direita
  })

  it('centro nos ombros e escala pela distância entre eles', () => {
    // Ombros em x 0.4 e 0.6 (distância 0.2), y 0.5. Mão direita em (0.6, 0.7).
    const f = frame({ pose: pose(0.5, 0.1), rightHand: hand(0.6, 0.7) })
    const vector = preprocessSequence([f], 1, 1)![0]!
    const rightHandStart = (7 + 21) * 2
    expect(vector[rightHandStart]).toBeCloseTo((0.6 - 0.5) / 0.2)
    expect(vector[rightHandStart + 1]).toBeCloseTo((0.7 - 0.5) / 0.2)
  })

  it('mesma pessoa em outro lugar e tamanho da imagem: mesmo resultado', () => {
    const near = frame({ pose: pose(0.5, 0.2), rightHand: hand(0.7, 0.9) })
    // A mesma cena, metade do tamanho e mais à esquerda: p' = (0.2, 0.1) + p × 0.5.
    const move = (p: Point): Point => ({ ...p, x: 0.2 + p.x * 0.5, y: 0.1 + p.y * 0.5 })
    const far = frame({ pose: near.pose!.map(move), rightHand: near.rightHand!.map(move) })
    const a = preprocessSequence([near], 1, 1)![0]!
    const b = preprocessSequence([far], 1, 1)![0]!
    a.forEach((value, i) => expect(b[i]).toBeCloseTo(value))
  })

  it('corrige a proporção da imagem (16:9 e 4:3 com a mesma geometria)', () => {
    // A mesma cena em pixels: ombros a 200 px um do outro, mão 100 px à direita do centro.
    const wide = frame({ pose: pose(0.5, 100 / 1920), rightHand: hand(0.5 + 100 / 1920, 0.5) })
    const narrow = frame({ pose: pose(0.5, 100 / 1440), rightHand: hand(0.5 + 100 / 1440, 0.5) })
    const a = preprocessSequence([wide], 1920 / 1080, 1)![0]!
    const b = preprocessSequence([narrow], 1440 / 1080, 1)![0]!
    a.forEach((value, i) => expect(b[i]).toBeCloseTo(value))
  })

  it('sem ombros no quadro: usa os ombros do quadro anterior', () => {
    const first = frame({ pose: pose(0.5, 0.1) })
    const noShoulders = frame({ pose: pose(0.5, 0.1, 0.1), rightHand: hand(0.6, 0.5) })
    const out = preprocessSequence([first, noShoulders], 1, 2)!
    expect(out[1]![(7 + 21) * 2]).toBeCloseTo(0.5)
  })

  it('exige referência', () => {
    expect(() => frameFeatures(frame({}), 1, null)).toThrow()
  })
})

describe('preprocessSequence', () => {
  it('sempre devolve FRAMES quadros', () => {
    const frames = Array.from({ length: 73 }, () => frame({ pose: pose() }))
    const out = preprocessSequence(frames, 16 / 9)!
    expect(out).toHaveLength(FRAMES)
    expect(out[0]).toHaveLength(FEATURES)
  })

  it('sem ombros em nenhum quadro: null', () => {
    expect(preprocessSequence([frame({}), frame({ rightHand: hand(0.5, 0.5) })], 1)).toBeNull()
  })
})

describe('resample', () => {
  it('interpola em linha reta e mantém as pontas', () => {
    const out = resample([[0], [10]], 5)
    expect(out.map((v) => v[0])).toEqual([0, 2.5, 5, 7.5, 10])
  })

  it('um quadro só é repetido', () => {
    expect(resample([[3, 4]], 3)).toEqual([
      [3, 4],
      [3, 4],
      [3, 4],
    ])
  })
})
