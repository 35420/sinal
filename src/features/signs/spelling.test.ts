import { describe, expect, it } from 'vitest'
import type { FramePoints, Point } from './quality'
import {
  HOLD_MS,
  LetterHold,
  raisedHand,
  readLetter,
  spelledLabel,
  spelledWord,
  type Hand,
} from './spelling'

/** Mão de mentira: 21 pontos; `open` muda a forma, `x`/`y` a posição. */
const hand = (open: number, x = 0.5, y = 0.3): Hand =>
  Array.from({ length: 21 }, (_, i) => [x + 0.02 * (i % 4) * open, y - 0.01 * i] as const)

function clocked(step = 66) {
  const hold = new LetterHold()
  let now = 0
  const push = (h: Hand | null) => hold.push(h, (now += step))
  return {
    push,
    /** Segura a mesma mão por `ms` e conta quantas letras saíram. */
    keep(h: Hand | null, ms: number) {
      let letters = 0
      for (let t = 0; t < ms; t += step) if (push(h)) letters++
      return letters
    },
  }
}

describe('LetterHold', () => {
  it('mão parada vira UMA letra, por mais que a pessoa segure', () => {
    expect(clocked().keep(hand(1), 3000)).toBe(1)
  })

  it('não lê antes de a mão ficar parada o tempo certo', () => {
    expect(clocked().keep(hand(1), HOLD_MS - 66)).toBe(0)
  })

  it('a mão mudando de forma o tempo todo não vira letra', () => {
    const c = clocked()
    let letters = 0
    for (let i = 0; i < 40; i++) if (c.push(hand(i % 2 ? 1 : 3))) letters++
    expect(letters).toBe(0)
  })

  it('forma nova, letra nova', () => {
    const c = clocked()
    expect(c.keep(hand(1), 1000)).toBe(1)
    expect(c.keep(hand(3), 1000)).toBe(1)
  })

  it('letra dobrada (SS, RR): precisa mover a mão para o lado ou tirar a mão', () => {
    const c = clocked()
    expect(c.keep(hand(1), 1000)).toBe(1)
    expect(c.keep(hand(1, 0.52), 1000)).toBe(0) // tremeu um pouco: a mesma letra
    expect(c.keep(hand(1, 0.85), 1000)).toBe(1) // moveu de lado: de novo
    c.keep(null, 600)
    expect(c.keep(hand(1, 0.85), 1000)).toBe(1) // tirou a mão e voltou
  })

  it('uma falha rápida do MediaPipe não repete a letra', () => {
    const c = clocked()
    expect(c.keep(hand(1), 1000)).toBe(1)
    c.push(null)
    expect(c.keep(hand(1), 1000)).toBe(0)
  })

  it('celular lento: um quadro sem a mão não repete a letra', () => {
    const c = clocked(500) // 2 quadros por segundo
    expect(c.keep(hand(1), 4000)).toBe(1)
    c.push(null)
    expect(c.keep(hand(1), 4000)).toBe(0)
  })

  it('guarda o caminho que a mão fez até parar, e só ele', () => {
    const hold = new LetterHold()
    for (let i = 0; i < 40; i++) hold.push(hand(1, 0.1 + i * 0.1), i * 100) // 4 s andando
    const stop = hand(1, 5)
    let read: Hand | null = null
    for (let i = 40; !read; i++) read = hold.push(stop, i * 100)
    const path = hold.movement(1500)
    expect(path.at(-1)).toEqual(stop) // termina onde a mão parou
    expect(path).toHaveLength(16) // 1,5 s antes disso, sem os quadros parados
  })

  it('tirou a mão: o caminho anterior não vale mais', () => {
    const hold = new LetterHold()
    for (let i = 0; i < 10; i++) hold.push(hand(1, 0.1 + i * 0.1), i * 100)
    for (let i = 10; i < 15; i++) hold.push(null, i * 100)
    expect(hold.movement(1500)).toEqual([])
  })
})

describe('raisedHand', () => {
  const at = (x: number, y: number): Point => ({ x, y, z: 0, visibility: 1 })
  const pose = Array.from({ length: 33 }, () => at(0.5, 0.5))
  pose[11] = at(0.65, 0.4)
  pose[12] = at(0.35, 0.4)
  const points = (y: number) => Array.from({ length: 21 }, () => at(0.4, y))

  it('usa a mão levantada e corrige a proporção da imagem', () => {
    const frame: FramePoints = { pose, leftHand: points(0.95), rightHand: points(0.3) }
    const result = raisedHand(frame, 4 / 3)
    expect(result).toHaveLength(21)
    expect(result![0]![0]).toBeCloseTo((0.4 * 4) / 3)
    expect(result![0]![1]).toBe(0.3)
  })

  it('mãos abaixadas ou ausentes não soletram', () => {
    expect(raisedHand({ pose, leftHand: null, rightHand: points(0.95) }, 4 / 3)).toBeNull()
    expect(raisedHand({ pose, leftHand: null, rightHand: null }, 4 / 3)).toBeNull()
  })
})

describe('readLetter', () => {
  const meta = {
    labels: ['A', 'B', 'C', 'Letra com movimento'],
    movingLabel: 'Letra com movimento',
    movingLetters: ['H', 'J'],
    threshold: 0.7,
    accuracyUnseenPeople: 0.9,
    dataset: 'teste',
  }

  it('com certeza: a letra entra e as outras viram opções de troca', () => {
    expect(readLetter([0.8, 0.15, 0.05, 0], meta)).toEqual({
      kind: 'letter',
      letter: 'A',
      options: ['B', 'C'],
    })
  })

  it('sem certeza: não escolhe pela pessoa', () => {
    expect(readLetter([0.4, 0.35, 0.05, 0.2], meta)).toEqual({
      kind: 'unsure',
      options: ['A', 'B', 'C'],
    })
  })

  it('letra com movimento: pede para a pessoa tocar em qual foi', () => {
    expect(readLetter([0.1, 0.1, 0, 0.8], meta)).toEqual({ kind: 'moving', options: ['H', 'J'] })
  })
})

describe('palavra soletrada', () => {
  it('usa a convenção da Libras, com hífens, e volta para a palavra', () => {
    expect(spelledLabel(['M', 'A', 'R', 'I', 'A'])).toBe('M-A-R-I-A')
    expect(spelledWord('M-A-R-I-A')).toBe('MARIA')
    expect(spelledWord('Ç')).toBe('Ç')
  })

  it('um sinal comum não é palavra soletrada', () => {
    expect(spelledWord('Vacina')).toBeNull()
    expect(spelledWord('Raio-X')).toBeNull()
  })
})
