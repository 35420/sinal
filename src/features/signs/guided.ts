/**
 * Gravação guiada: os sinais que mais faltam para um atendimento, do mais urgente ao
 * menos urgente. Quem grava poucos minutos já ajuda nos primeiros da lista.
 * O app só mostra a palavra: quem sabe o sinal é a pessoa que sinaliza.
 */
export const GUIDED_SIGNS = [
  'Dor',
  'Ajudar',
  'Remédio',
  'Alergia',
  'Respirar',
  'Febre',
  'Médico (doutor)',
  'Acidente',
  'Sangue',
  'Desmaio',
  'Sim',
  'Não',
  'Grave',
  'Cair',
  'Vomitar',
  'Enjoo',
  'Tonto (confuso)',
  'Dor de cabeça',
  'Tosse',
  'Diarreia',
  'Barriga',
  'Coceira',
  'Pressão',
  'Diabetes',
  'Grávida',
  'Dente',
  'Enfermeira',
  'Hospital',
  'Onde',
  'Quando',
]

/** Vezes que cada pessoa faz cada sinal (como na base MINDS-Libras). */
export const REPETITIONS = 5

export type GuidedStep = {
  /** Sinal a gravar agora (null: terminou a lista). */
  sign: string | null
  /** Posição do sinal na lista (0 = primeiro). */
  index: number
  /** Repetições já gravadas deste sinal. */
  done: number
  /** Sinais com todas as repetições. */
  completed: number
}

/** O que gravar agora. `recorded`: um item por exemplo já gravado por esta pessoa. */
export function guidedStep(signs: string[], recorded: string[], skipped: string[]): GuidedStep {
  const count = (sign: string) => recorded.filter((s) => s === sign).length
  const completed = signs.filter((sign) => count(sign) >= REPETITIONS).length
  const index = signs.findIndex((sign) => count(sign) < REPETITIONS && !skipped.includes(sign))
  const sign = signs[index] ?? null
  return { sign, index, done: sign ? count(sign) : 0, completed }
}
