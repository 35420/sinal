import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildPhrase, LEXICON } from './phrase'

describe('buildPhrase', () => {
  it('sem sinais: vazio', () => {
    expect(buildPhrase([])).toEqual({ gloss: '', sentence: '' })
  })

  it('glosa em maiúsculas, na ordem sinalizada', () => {
    expect(buildPhrase(['Vacina', 'Medo']).gloss).toBe('VACINA MEDO')
  })

  it('plural com número', () => {
    expect(buildPhrase(['Cinco', 'Maçã']).sentence).toBe('Cinco maçãs.')
  })

  it('concordância de gênero', () => {
    expect(buildPhrase(['Bala', 'Amarelo']).sentence).toBe('Bala amarela.')
    expect(buildPhrase(['Banco', 'Amarelo']).sentence).toBe('Banco amarelo.')
    expect(buildPhrase(['Cinco', 'Bala', 'Amarelo']).sentence).toBe('Cinco balas amarelas.')
    expect(buildPhrase(['Cinco', 'Banco', 'Ruim']).sentence).toBe('Cinco bancos ruins.')
  })

  it('sentimento + coisa ganha "de"', () => {
    expect(buildPhrase(['Medo', 'Sapo']).sentence).toBe('Medo de sapo.')
  })

  it('verbo fica sem conjugar: não inventa sujeito nem tempo', () => {
    const { sentence } = buildPhrase(['Conhecer', 'Esquina'])
    expect(sentence).toBe('Conhecer esquina.')
    expect(sentence).not.toMatch(/\b(eu|você|ele|ela|conheço|conheci)\b/i)
  })

  it('palavra soletrada: hífens nos sinais, palavra inteira na frase', () => {
    const phrase = buildPhrase(['Medo', 'M-A-R-I-A'])
    expect(phrase.gloss).toBe('MEDO M-A-R-I-A')
    expect(phrase.sentence).toBe('Medo, MARIA.')
  })

  it('sem regra para o par: palavras separadas por vírgula', () => {
    expect(buildPhrase(['Vacina', 'Medo']).sentence).toBe('Vacina, medo.')
  })

  it('nome próprio mantém maiúscula', () => {
    expect(buildPhrase(['Aproveitar', 'América']).sentence).toBe('Aproveitar América.')
  })

  it('não acrescenta palavras além de "de" e das terminações', () => {
    const labels = ['Filho', 'Medo', 'Barulho', 'Vontade', 'Banheiro', 'Acontecer']
    const words = buildPhrase(labels).sentence.toLowerCase().replace(/[.,]/g, '').split(' ')
    const allowed = new Set(labels.map((l) => LEXICON[l]!.pt.toLowerCase()).concat('de'))
    for (const word of words) expect(allowed.has(word), word).toBe(true)
  })

  it('sinal fora do léxico: palavra sozinha, sem parênteses', () => {
    expect(buildPhrase(['Médico (doutor)', 'Febre']).sentence).toBe('Médico, febre.')
  })

  it('cobre todos os sinais do modelo', () => {
    const meta = JSON.parse(
      readFileSync(join(process.cwd(), 'public/models/libras_signs.json'), 'utf8'),
    ) as { labels: string[]; noneLabel: string }
    for (const label of meta.labels.filter((l) => l !== meta.noneLabel)) {
      expect(LEXICON[label], label).toBeDefined()
    }
  })
})
