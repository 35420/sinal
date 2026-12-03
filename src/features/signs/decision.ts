/*
 * Decisão a partir das probabilidades do modelo. Função pura (testável).
 * Abaixo do limite, ou quando o mais provável é "Nenhum sinal", o app NÃO chuta:
 * mostra "Não reconheci, tente novamente".
 */

export type SignModelMeta = {
  model: string
  labels: string[]
  noneLabel: string
  threshold: number
  frames: number
  features: number
  preprocessVersion: number
  /** Acerto medido com pessoas fora do treino; null = ainda não medido (modelo de teste). */
  accuracyUnseenPeople: number | null
  /** Modelo de teste: os sinais antigos e os de saúde acertam muito diferente (0 a 1). */
  accuracyByGroup?: {
    known: { signs: number; top1: number }
    health: { signs: number; top1: number; top3: number }
  }
  /**
   * Sinais em que a certeza do modelo vale alguma coisa. Nos outros (poucos vídeos no treino),
   * ele erra mesmo quando tem "certeza": o app nunca afirma, só pergunta "Foi algum destes?".
   */
  trustedLabels?: string[]
  /** Modelo de teste, que não vai para o app publicado. */
  experimental?: boolean
  trainedAt: string
  dataset: string
}

export type Decision =
  | { kind: 'sign'; label: string; confidence: number }
  | { kind: 'none'; confidence: number }
  | { kind: 'unsure'; best: string; confidence: number }

export function softmax(logits: ArrayLike<number>): number[] {
  const values = Array.from(logits)
  const max = Math.max(...values)
  const exps = values.map((v) => Math.exp(v - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((v) => v / sum)
}

export type Candidate = { label: string; confidence: number }

/**
 * Os `k` sinais mais prováveis (sem "Nenhum sinal"), do mais para o menos
 * provável. Servem de sugestões: a pessoa escolhe o certo (nada entra na frase
 * sem confirmação). Útil quando o modelo ainda erra muito (poucos exemplos).
 */
export function topCandidates(
  probabilities: number[],
  meta: Pick<SignModelMeta, 'labels' | 'noneLabel'>,
  k = 3,
): Candidate[] {
  return probabilities
    .map((confidence, i) => ({ label: meta.labels[i] ?? '', confidence }))
    .filter((c) => c.label && c.label !== meta.noneLabel)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, k)
}

export function decide(probabilities: number[], meta: SignModelMeta): Decision {
  let best = 0
  for (let i = 1; i < probabilities.length; i++) {
    if (probabilities[i]! > probabilities[best]!) best = i
  }
  const label = meta.labels[best] ?? ''
  const confidence = probabilities[best] ?? 0
  if (label === meta.noneLabel) return { kind: 'none', confidence }
  const trusted = meta.trustedLabels?.includes(label) ?? true
  if (confidence < meta.threshold || !trusted) return { kind: 'unsure', best: label, confidence }
  return { kind: 'sign', label, confidence }
}
