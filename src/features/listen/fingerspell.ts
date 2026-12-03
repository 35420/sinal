/*
 * Frase em português → palavras com as mãos do alfabeto manual (datilologia).
 * Funções puras. É português soletrado, não é tradução para Libras.
 */

export type SpelledLetter = {
  /** Como se escreve: "Ã", "Ç" ou um número inteiro ("37,5"). */
  text: string
  /** Letra da foto em public/alphabet, ou null (número: não temos a foto). */
  hand: string | null
  /** A letra é feita com movimento: a foto mostra só a forma da mão. */
  moving: boolean
}

export type SpelledWord = { text: string; letters: SpelledLetter[] }

const MOVING = 'HJKXZÇ'

/** Letras e números juntos; vírgula, ponto, dois-pontos e barra só entre números. */
const WORDS = /(?:\p{N}+(?:[.,:/]\p{N}+)*|\p{L})+/gu
const PARTS = /\p{N}+(?:[.,:/]\p{N}+)*|\p{L}/gu

function spellPart(text: string): SpelledLetter {
  const plain = text.normalize('NFD').replace(/\p{M}/gu, '')
  return {
    text,
    hand: /^[A-Z]$/.test(plain) ? plain : null,
    moving: MOVING.includes(text),
  }
}

export function spellPhrase(phrase: string): SpelledWord[] {
  const upper = phrase.normalize('NFC').toLocaleUpperCase('pt-BR')
  return (upper.match(WORDS) ?? []).map((text) => ({
    text,
    letters: (text.match(PARTS) ?? []).map(spellPart),
  }))
}

export const hasMovingLetter = (words: SpelledWord[]) =>
  words.some((word) => word.letters.some((letter) => letter.moving))
