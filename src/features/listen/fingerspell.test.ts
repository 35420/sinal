import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { hasMovingLetter, spellPhrase } from './fingerspell'

const hands = (phrase: string) =>
  spellPhrase(phrase).map((word) => word.letters.map((letter) => letter.hand ?? letter.text))

describe('spellPhrase', () => {
  it('separa em palavras e letras maiúsculas, sem pontuação', () => {
    const words = spellPhrase('Onde dói, agora?')
    expect(words.map((word) => word.text)).toEqual(['ONDE', 'DÓI', 'AGORA'])
    expect(words[0]!.letters.map((letter) => letter.text)).toEqual(['O', 'N', 'D', 'E'])
  })

  it('letra com acento usa a mão da letra sem acento, e continua escrita com acento', () => {
    expect(hands('pressão')).toEqual([['P', 'R', 'E', 'S', 'S', 'A', 'O']])
    expect(spellPhrase('pressão')[0]!.letters[5]!.text).toBe('Ã')
  })

  it('acento separado da letra (como alguns teclados mandam) não vira letra nova', () => {
    expect(spellPhrase('dói')[0]!.letters).toHaveLength(3)
  })

  it('Ç usa a mão do C, com movimento', () => {
    expect(spellPhrase('ç')[0]!.letters).toEqual([{ text: 'Ç', hand: 'C', moving: true }])
  })

  it('marca só as letras que têm movimento', () => {
    const moving = spellPhrase('ABCDEFGHIJKLMNOPQRSTUVWXYZ')[0]!.letters.filter((l) => l.moving)
    expect(moving.map((l) => l.text).join('')).toBe('HJKXZ')
    expect(hasMovingLetter(spellPhrase('hoje'))).toBe(true)
    expect(hasMovingLetter(spellPhrase('dor'))).toBe(false)
  })

  it('número fica inteiro e sem mão: não temos as mãos dos números', () => {
    const words = spellPhrase('Febre de 37,5 há 2 dias')
    expect(words.map((word) => word.text)).toEqual(['FEBRE', 'DE', '37,5', 'HÁ', '2', 'DIAS'])
    expect(words[2]!.letters).toEqual([{ text: '37,5', hand: null, moving: false }])
  })

  it('letras e números juntos (B12)', () => {
    expect(spellPhrase('B12')[0]!.letters).toEqual([
      { text: 'B', hand: 'B', moving: false },
      { text: '12', hand: null, moving: false },
    ])
  })

  it('nada para soletrar: lista vazia', () => {
    expect(spellPhrase('  ... ')).toEqual([])
  })

  it('existe a imagem de todas as letras', () => {
    for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
      expect(existsSync(join(process.cwd(), `public/alphabet/${letter}.webp`)), letter).toBe(true)
  })
})
