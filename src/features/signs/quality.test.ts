import { describe, expect, it } from 'vitest'
import {
  bodyVisible,
  handsStatus,
  meanLuma,
  QualityTracker,
  type FramePoints,
  type Point,
} from './quality'

const pt = (x: number, y: number, visibility = 1): Point => ({ x, y, z: 0, visibility })

/** Pose com 33 pontos no centro e ombros em (0.4, 0.5) e (0.6, 0.5). */
function pose(shoulderVisibility = 1): Point[] {
  const points = Array.from({ length: 33 }, () => pt(0.5, 0.5))
  points[11] = pt(0.6, 0.5, shoulderVisibility)
  points[12] = pt(0.4, 0.5, shoulderVisibility)
  return points
}

const hand = (x: number, y: number) => Array.from({ length: 21 }, () => pt(x, y))

const frame = (partial: Partial<FramePoints>): FramePoints => ({
  pose: null,
  leftHand: null,
  rightHand: null,
  ...partial,
})

describe('meanLuma', () => {
  it('preto é 0, branco é 255', () => {
    expect(meanLuma(new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255]))).toBe(0)
    expect(meanLuma(new Uint8ClampedArray([255, 255, 255, 255]))).toBeCloseTo(255)
  })

  it('verde pesa mais que azul (luminância)', () => {
    const green = meanLuma(new Uint8ClampedArray([0, 200, 0, 255]))
    const blue = meanLuma(new Uint8ClampedArray([0, 0, 200, 255]))
    expect(green).toBeGreaterThan(blue)
  })

  it('imagem vazia não quebra', () => {
    expect(meanLuma(new Uint8ClampedArray())).toBe(0)
  })
})

describe('bodyVisible', () => {
  it('precisa dos dois ombros com confiança', () => {
    expect(bodyVisible(pose())).toBe(true)
    expect(bodyVisible(pose(0.2))).toBe(false)
    expect(bodyVisible(null)).toBe(false)
  })
})

describe('handsStatus', () => {
  it('sem mãos, mãos na borda e mãos dentro', () => {
    expect(handsStatus(frame({}))).toBe('none')
    expect(handsStatus(frame({ rightHand: hand(0.5, 0.5) }))).toBe('ok')
    expect(handsStatus(frame({ rightHand: hand(0.5, 0.5), leftHand: hand(0.99, 0.5) }))).toBe(
      'edge',
    )
  })
})

describe('QualityTracker', () => {
  it('tudo certo não gera aviso', () => {
    const tracker = new QualityTracker(5)
    let issues = tracker.push(frame({ pose: pose(), rightHand: hand(0.5, 0.6) }), 120)
    for (let i = 0; i < 5; i++)
      issues = tracker.push(frame({ pose: pose(), rightHand: hand(0.5, 0.6) }))
    expect(issues).toEqual([])
  })

  it('avisa pouca luz, sem corpo e sem mãos', () => {
    const tracker = new QualityTracker(5)
    let issues = tracker.push(frame({}), 20)
    for (let i = 0; i < 5; i++) issues = tracker.push(frame({}))
    expect(issues).toEqual(['dark', 'no_body', 'no_hands'])
  })

  it('um quadro ruim isolado não faz o aviso piscar', () => {
    const tracker = new QualityTracker(5)
    for (let i = 0; i < 4; i++) tracker.push(frame({ pose: pose(), rightHand: hand(0.5, 0.6) }))
    expect(tracker.push(frame({ pose: pose() }))).toEqual([])
  })

  it('mãos saindo da imagem', () => {
    const tracker = new QualityTracker(4)
    let issues: string[] = []
    for (let i = 0; i < 4; i++)
      issues = tracker.push(frame({ pose: pose(), rightHand: hand(0.995, 0.5) }))
    expect(issues).toEqual(['hands_edge'])
  })
})
