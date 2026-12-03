import { describe, expect, it } from 'vitest'
import { decide, softmax, topCandidates, type SignModelMeta } from './decision'
import {
  DOWN_MS,
  END_MIN_FRAMES,
  LOST_MS,
  MAX_MS,
  MAX_FRAMES,
  MIN_HAND_FRAMES,
  PRE_ROLL,
  REST_MS,
  SignSegmenter,
  START_FRAMES,
} from './segmenter'
import type { FramePoints, Point } from './quality'

const meta: SignModelMeta = {
  model: 'teste',
  labels: ['Medo', 'Vacina', 'Nenhum sinal'],
  noneLabel: 'Nenhum sinal',
  threshold: 0.6,
  frames: 40,
  features: 100,
  preprocessVersion: 1,
  accuracyUnseenPeople: 0.8,
  trainedAt: '2026-11-27',
  dataset: 'teste',
}

describe('topCandidates', () => {
  it('ordena do mais provável e nunca sugere "Nenhum sinal"', () => {
    const top = topCandidates([0.2, 0.1, 0.7], meta, 3)
    expect(top.map((c) => c.label)).toEqual(['Medo', 'Vacina'])
    expect(top[0]!.confidence).toBeCloseTo(0.2)
  })

  it('respeita o limite k', () => {
    expect(topCandidates([0.5, 0.4, 0.1], meta, 1)).toEqual([{ label: 'Medo', confidence: 0.5 }])
  })
})

describe('softmax', () => {
  it('soma 1 e preserva a ordem', () => {
    const p = softmax([1, 3, 2])
    expect(p.reduce((a, b) => a + b)).toBeCloseTo(1)
    expect(p[1]).toBeGreaterThan(p[2]!)
    expect(p[2]).toBeGreaterThan(p[0]!)
  })

  it('não estoura com números grandes', () => {
    expect(softmax([1000, 1000])).toEqual([0.5, 0.5])
  })
})

describe('decide', () => {
  it('confiança alta: mostra o sinal', () => {
    expect(decide([0.9, 0.05, 0.05], meta)).toEqual({
      kind: 'sign',
      label: 'Medo',
      confidence: 0.9,
    })
  })

  it('abaixo do limite: não chuta', () => {
    expect(decide([0.5, 0.4, 0.1], meta)).toEqual({ kind: 'unsure', best: 'Medo', confidence: 0.5 })
  })

  it('sinal fora da lista de confiança nunca é afirmado, mesmo com certeza alta', () => {
    const test = { ...meta, trustedLabels: ['Medo'] }
    const second = meta.labels[1]!
    expect(decide([0.95, 0.03, 0.02], test).kind).toBe('sign')
    expect(decide([0.03, 0.95, 0.02], test)).toEqual({
      kind: 'unsure',
      best: second,
      confidence: 0.95,
    })
  })

  it('"Nenhum sinal" mais provável: não mostra palavra', () => {
    expect(decide([0.1, 0.1, 0.8], meta)).toEqual({ kind: 'none', confidence: 0.8 })
  })
})

const empty: FramePoints = { pose: null, leftHand: null, rightHand: null }
const withHand: FramePoints = {
  pose: null,
  leftHand: null,
  rightHand: [{ x: 0.5, y: 0.5, z: 0, visibility: 1 }],
}

/** Segmentador com relógio de mentira: cada quadro avança `step` ms. */
function clocked(step: number) {
  const s = new SignSegmenter()
  let now = 0
  return {
    s,
    push: (frame: FramePoints) => {
      now += step
      return s.push(frame, now)
    },
  }
}

/** Quadros sem mão até a gravação terminar (`out` null: sinal curto, descartado). */
function pushEmptyUntilEnd({ s, push }: ReturnType<typeof clocked>, limit = 100) {
  for (let i = 1; i <= limit; i++) {
    const out = push(empty)
    if (!s.isRecording) return { out, emptyFrames: i }
  }
  throw new Error('não terminou')
}

describe('SignSegmenter', () => {
  it('começa quando a mão aparece e termina quando some', () => {
    const seg = clocked(33)
    const { s, push } = seg
    for (let i = 0; i < 10; i++) expect(push(empty)).toBeNull()
    for (let i = 0; i < 20; i++) expect(push(withHand)).toBeNull()
    expect(s.isRecording).toBe(true)
    const { out, emptyFrames } = pushEmptyUntilEnd(seg)
    expect(out).not.toBeNull()
    // Inclui os quadros antes do começo (pre-roll), o sinal e o fim.
    expect(out!.length).toBe(PRE_ROLL + START_FRAMES + (20 - START_FRAMES) + emptyFrames)
    expect(s.isRecording).toBe(false)
  })

  it('o fim é por tempo: celular lento não espera mais', () => {
    for (const step of [33, 100]) {
      const seg = clocked(step)
      for (let i = 0; i < 20; i++) seg.push(withHand)
      const { emptyFrames } = pushEmptyUntilEnd(seg)
      // Espera ~DOWN_MS (com um mínimo de quadros), seja a 30 ou a 10 quadros/s.
      const waited = (emptyFrames - 1) * step
      expect(waited).toBeLessThan(Math.max(DOWN_MS, (END_MIN_FRAMES - 1) * step) + step)
      expect(emptyFrames).toBeGreaterThanOrEqual(END_MIN_FRAMES)
    }
  })

  /** Pessoa de frente: ombros em y = 0,4 (largura 0,3) e os punhos na altura pedida. */
  const person = (wristY: number, handSeen: boolean): FramePoints => {
    const at = (x: number, y: number): Point => ({ x, y, z: 0, visibility: 1 })
    const pose = Array.from({ length: 33 }, () => at(0.5, 0.5))
    pose[11] = at(0.65, 0.4)
    pose[12] = at(0.35, 0.4)
    pose[15] = at(0.65, 0.95) // o outro braço, sempre abaixado
    pose[16] = at(0.4, wristY)
    return { pose, leftHand: null, rightHand: handSeen ? [at(0.4, wristY)] : null }
  }
  const raised = person(0.4, true)

  it('braço abaixado termina o sinal, mesmo com a mão ainda na imagem', () => {
    const { s, push } = clocked(33)
    for (let i = 0; i < 20; i++) push(raised)
    let waited = 0
    let out: FramePoints[] | null = null
    for (; !out && waited < 1000; waited += 33) out = push(person(0.95, true))
    expect(out).not.toBeNull()
    expect(waited).toBeLessThan(DOWN_MS + 2 * 33)
    // Com as mãos paradas embaixo, não começa outro sinal.
    for (let i = 0; i < 30; i++) push(person(0.95, true))
    expect(s.isRecording).toBe(false)
  })

  it('mão perdida no meio do sinal (braço levantado) não corta o sinal', () => {
    const { s, push } = clocked(33)
    for (let i = 0; i < 10; i++) push(raised)
    for (let t = 0; t + 33 < LOST_MS; t += 33) expect(push(person(0.4, false))).toBeNull()
    expect(s.isRecording).toBe(true)
    push(raised) // a mão voltou: o sinal continua
    for (let i = 0; i < 10; i++) expect(push(person(0.4, false))).toBeNull()
    expect(s.isRecording).toBe(true)
  })

  it('braço que segura o celular (punho fora da imagem) não prende o sinal', () => {
    const { s, push } = clocked(33)
    const holding = (f: FramePoints): FramePoints => ({
      ...f,
      pose: f.pose!.map((p, i) => (i === 15 ? { ...p, x: 1.2, y: 0.5 } : p)),
    })
    for (let i = 0; i < 20; i++) push(holding(raised))
    let out: FramePoints[] | null = null
    for (let i = 0; i < 10 && !out; i++) out = push(holding(person(0.95, false)))
    expect(out).not.toBeNull()
    expect(s.isRecording).toBe(false)
  })

  /** Punho na altura da barriga (0,9 largura de ombro abaixo dos ombros), tremendo um pouco. */
  const belly = (i: number) => person(0.76 + (i % 2) * 0.01, true)

  it('mãos descansando na barriga terminam o sinal em menos de 1 segundo', () => {
    for (const step of [33, 100]) {
      const { push } = clocked(step)
      for (let t = 0; t < 1000; t += step) push(raised)
      let waited = 0
      let out: FramePoints[] | null = null
      for (let i = 0; !out && waited < 3000; i++, waited += step) out = push(belly(i))
      expect(out).not.toBeNull()
      expect(waited).toBeLessThan(REST_MS + 3 * step)
    }
  })

  it('sinal no alto e mãos descendo devagar até a barriga: o sinal não é descartado', () => {
    const { push } = clocked(33)
    for (let i = 0; i < 20; i++) push(person(0.5, true))
    let out: FramePoints[] | null = null
    for (let i = 0; i < 80 && !out; i++) out = push(person(Math.min(0.5 + i * 0.01, 0.76), true))
    expect(out).not.toBeNull()
  })

  it('mãos paradas na barriga não viram sinal, nem ao ligar a câmera nem depois', () => {
    const { s, push } = clocked(33)
    for (let i = 0; i < 150; i++) expect(push(belly(i))).toBeNull()
    expect(s.isRecording).toBe(false)
    // Começou a sinalizar: grava normalmente.
    for (let i = 0; i < 20; i++) push(raised)
    expect(s.isRecording).toBe(true)
  })

  it('sinal feito na barriga, com movimento, não é cortado', () => {
    const { s, push } = clocked(33)
    for (let i = 0; i < 10; i++) push(raised)
    // Vai e volta a cada ~0,4 s na altura da barriga.
    for (let i = 0; i < 60; i++) expect(push(person(i % 24 < 12 ? 0.74 : 0.84, true))).toBeNull()
    expect(s.isRecording).toBe(true)
  })

  it('mão parada no alto (no peito ou no rosto) faz parte do sinal', () => {
    const { s, push } = clocked(33)
    for (let i = 0; i < 60; i++) expect(push(person(0.5, true))).toBeNull()
    expect(s.isRecording).toBe(true)
  })

  it('mão por um instante só: não é sinal', () => {
    const s = new SignSegmenter()
    s.push(withHand)
    s.push(empty)
    expect(s.isRecording).toBe(false)
  })

  it('sinal curto demais é descartado', () => {
    const seg = clocked(33)
    for (let i = 0; i < PRE_ROLL; i++) seg.push(empty)
    for (let i = 0; i < START_FRAMES; i++) seg.push(withHand)
    expect(START_FRAMES).toBeLessThan(MIN_HAND_FRAMES)
    expect(pushEmptyUntilEnd(seg).out).toBeNull()
  })

  it('para sozinho no tamanho máximo', () => {
    const { push } = clocked(10)
    let out: FramePoints[] | null = null
    for (let i = 0; i < MAX_FRAMES + START_FRAMES && !out; i++) out = push(withHand)
    expect(out?.length).toBe(MAX_FRAMES)
  })

  it('para sozinho no tempo máximo (celular lento)', () => {
    const { push } = clocked(200)
    let out: FramePoints[] | null = null
    let n = 0
    for (; n < 200 && !out; n++) out = push(withHand)
    expect(out).not.toBeNull()
    expect(out!.length).toBeLessThan(MAX_FRAMES)
    expect((n - START_FRAMES) * 200).toBeLessThanOrEqual(MAX_MS + 200)
  })
})
