/*
 * Etapa 6: sequência de sinais → frase aproximada em português. Função pura.
 *
 * A Libras tem gramática própria (sem artigos e preposições, verbos sem
 * conjugação, ordem tópico-comentário). Por isso o app:
 * - mostra sempre os SINAIS reconhecidos (glosa, em maiúsculas);
 * - monta uma frase só com regras que acrescentam GRAMÁTICA do português
 *   (plural, concordância, "de"), nunca informação que não foi sinalizada:
 *   não inventa sujeito ("eu"), tempo do verbo, artigo nem palavra nova.
 * Sem IA e sem internet.
 */

import { spelledWord } from './spelling'

type Kind = 'noun' | 'adjective' | 'number' | 'verb' | 'feeling'

type Entry = {
  kind: Kind
  /** Forma em português (minúscula, salvo nome próprio). */
  pt: string
  gender?: 'm' | 'f'
  plural?: string
  /** Adjetivo: forma feminina. */
  feminine?: string
}

/** Os 20 sinais do modelo (nomes iguais aos de public/models/libras_signs.json). */
export const LEXICON: Record<string, Entry> = {
  Acontecer: { kind: 'verb', pt: 'acontecer' },
  Aluno: { kind: 'noun', pt: 'aluno', gender: 'm', plural: 'alunos' },
  Amarelo: { kind: 'adjective', pt: 'amarelo', feminine: 'amarela' },
  América: { kind: 'noun', pt: 'América', gender: 'f' },
  Aproveitar: { kind: 'verb', pt: 'aproveitar' },
  Bala: { kind: 'noun', pt: 'bala', gender: 'f', plural: 'balas' },
  Banco: { kind: 'noun', pt: 'banco', gender: 'm', plural: 'bancos' },
  Banheiro: { kind: 'noun', pt: 'banheiro', gender: 'm', plural: 'banheiros' },
  Barulho: { kind: 'noun', pt: 'barulho', gender: 'm', plural: 'barulhos' },
  Cinco: { kind: 'number', pt: 'cinco' },
  Conhecer: { kind: 'verb', pt: 'conhecer' },
  Espelho: { kind: 'noun', pt: 'espelho', gender: 'm', plural: 'espelhos' },
  Esquina: { kind: 'noun', pt: 'esquina', gender: 'f', plural: 'esquinas' },
  Filho: { kind: 'noun', pt: 'filho', gender: 'm', plural: 'filhos' },
  Maçã: { kind: 'noun', pt: 'maçã', gender: 'f', plural: 'maçãs' },
  Medo: { kind: 'feeling', pt: 'medo' },
  Ruim: { kind: 'adjective', pt: 'ruim', feminine: 'ruim' },
  Sapo: { kind: 'noun', pt: 'sapo', gender: 'm', plural: 'sapos' },
  Vacina: { kind: 'noun', pt: 'vacina', gender: 'f', plural: 'vacinas' },
  Vontade: { kind: 'feeling', pt: 'vontade' },
}

export type Phrase = {
  /** Glosa: os sinais como foram reconhecidos, em maiúsculas (convenção da Libras). */
  gloss: string
  /** Frase aproximada em português, ou '' sem sinais. */
  sentence: string
}

const upper = (label: string) => label.toLocaleUpperCase('pt-BR')
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1)

/** Junta sinais vizinhos em grupos com uma regra gramatical simples. */
function groups(labels: string[]): string[] {
  const out: string[] = []
  let i = 0
  while (i < labels.length) {
    const a = LEXICON[labels[i]!]
    const b = LEXICON[labels[i + 1] ?? '']
    const c = LEXICON[labels[i + 2] ?? '']

    // Palavra soletrada (M-A-R-I-A): escrita como foi soletrada, em maiúsculas.
    const spelled = spelledWord(labels[i]!)
    if (spelled) {
      out.push(spelled)
      i += 1
      continue
    }
    if (!a) {
      // Sinal fora do léxico (ex.: modelo de teste): a palavra sozinha, sem a
      // explicação entre parênteses ("Médico (doutor)" → "médico").
      out.push(
        labels[i]!.replace(/\s*\(.*?\)/g, '')
          .trim()
          .toLocaleLowerCase('pt-BR'),
      )
      i += 1
      continue
    }
    // CINCO + coisa (+ cor/qualidade): "cinco maçãs (amarelas)"
    if (a.kind === 'number' && b?.kind === 'noun' && b.plural) {
      let text = `${a.pt} ${b.plural}`
      let used = 2
      if (c?.kind === 'adjective') {
        const adjective = b.gender === 'f' ? c.feminine! : c.pt
        text += ` ${adjective === 'ruim' ? 'ruins' : `${adjective}s`}`
        used = 3
      }
      out.push(text)
      i += used
      continue
    }
    // Coisa + cor/qualidade, com concordância: "bala amarela", "banco ruim"
    if (a.kind === 'noun' && b?.kind === 'adjective') {
      out.push(`${a.pt} ${a.gender === 'f' ? b.feminine : b.pt}`)
      i += 2
      continue
    }
    // Sentimento + coisa: "medo de sapo", "vontade de maçã"
    if (a.kind === 'feeling' && b?.kind === 'noun') {
      out.push(`${a.pt} de ${b.pt}`)
      i += 2
      continue
    }
    // Verbo + coisa, sem conjugar (o sujeito e o tempo não foram sinalizados)
    if (a.kind === 'verb' && b?.kind === 'noun') {
      out.push(`${a.pt} ${b.pt}`)
      i += 2
      continue
    }
    out.push(a.pt)
    i += 1
  }
  return out
}

export function buildPhrase(labels: string[]): Phrase {
  if (labels.length === 0) return { gloss: '', sentence: '' }
  const parts = groups(labels)
  return {
    gloss: labels.map(upper).join(' '),
    sentence: `${capitalize(parts.join(', '))}.`,
  }
}
