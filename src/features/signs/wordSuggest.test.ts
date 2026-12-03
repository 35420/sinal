import { describe, expect, it } from 'vitest'
import { suggestWords } from './wordSuggest'

const type = (word: string) => suggestWords([...word])

describe('sugerir palavras ao soletrar', () => {
  it('completa a partir do começo, no máximo 3', () => {
    expect(type('MAR')).toContain('MARIA')
    expect(type('MAR').length).toBeLessThanOrEqual(3)
  })

  it('com uma letra só não sugere: seriam palavras demais', () => {
    expect(type('M')).toEqual([])
    expect(type('')).toEqual([])
  })

  it('acento e Ç não atrapalham, e a sugestão vem escrita certa', () => {
    expect(type('JOAO')).toContain('JOÃO')
    expect(type('CABE')).toContain('CABEÇA')
  })

  it('não repete a palavra que já está completa', () => {
    expect(type('MARIA')).not.toContain('MARIA')
  })

  it('aceita uma letra parecida que a câmera troca (F e T)', () => {
    expect(type('TEBR')).toContain('FEBRE')
  })

  it('remédio só com as letras exatas: nomes parecidos são perigosos', () => {
    expect(type('DIPI')).toContain('DIPIRONA')
    expect(type('LOSAR')).toContain('LOSARTANA')
    // Trocar E por S levaria a LOSARTANA e a SERTRALINA. Não pode.
    expect(type('LOEAR')).toEqual([])
    expect(type('EERTRA')).toEqual([])
  })

  it('palavra desconhecida: nenhuma sugestão', () => {
    expect(type('QWRT')).toEqual([])
  })
})
