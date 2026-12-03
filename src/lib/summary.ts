import { regionById, sinceById, symptoms as allSymptoms } from '../content'
import { findRedFlags } from './redFlags'
import type { CommunicationMode, Complaint, HealthCard } from './types'

/*
 * Resumo para o profissional: função pura, só com modelos de frase. Sem IA.
 * Regra de ouro: campo vazio vira "não informado". Nunca deduzir
 * "sem alergia" (ou qualquer negativa) por falta de dado.
 */

export const NOT_INFORMED = 'não informado'

export type Summary = {
  /** Ex.: "Sou surdo(a). Uso Libras." */
  communication: string
  /** Frases curtas, uma por linha. */
  lines: string[]
  /** Sintomas de alerta marcados (texto). Vazio = nenhum. */
  redFlags: string[]
}

const communicationText: Record<CommunicationMode, string> = {
  libras: 'Uso Libras.',
  writing: 'Prefiro escrita.',
  lipreading: 'Faço leitura labial.',
}

export function communicationLine(card?: Pick<HealthCard, 'communication'>): string {
  const modes: CommunicationMode[] = card?.communication.length ? card.communication : ['libras']
  return ['Sou surdo(a).', ...modes.map((mode) => communicationText[mode])].join(' ')
}

/** "a", "a e b", "a, b e c" */
export function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const isBlank = (text?: string) => !text || text.trim() === ''

export function buildSummary(complaint: Complaint, card?: HealthCard): Summary {
  const regions = complaint.regionIds.flatMap((id) => regionById.get(id) ?? [])
  // Ordem fixa do conteúdo (dor primeiro), não a ordem dos toques: resumo previsível.
  const symptoms = allSymptoms.filter((s) => complaint.symptomIds.includes(s.id))
  const regionPhrase = joinPt(regions.map((r) => r.inPt))

  // A região só vai junto do sintoma quando não há dúvida de onde ele está:
  // uma região só, ou um sintoma só. Ex.: febre + picada, em olhos + corpo todo:
  // não dá para saber onde foi a picada, então a região vira a linha "Local".
  const mergeRegion = regions.length > 0 && (regions.length === 1 || symptoms.length === 1)
  const regionUsed = mergeRegion && symptoms.some((s) => s.localized)

  const lines: string[] = []
  if (symptoms.length === 0) lines.push(`Sintoma: ${NOT_INFORMED}.`)
  for (const s of symptoms) {
    lines.push(s.localized && regionUsed ? `${s.summaryPt} ${regionPhrase}.` : `${s.summaryPt}.`)
  }

  if (!regionUsed) {
    lines.push(
      regions.length > 0
        ? `Local: ${joinPt(regions.map((r) => r.labelPt.toLowerCase()))}.`
        : `Local: ${NOT_INFORMED}.`,
    )
  }

  // "Quanto incomoda" vale para tudo o que a pessoa sente (não é nota da febre
  // nem só da dor), por isso fica numa linha própria, com a pergunta que ela respondeu.
  lines.push(
    complaint.intensity === null
      ? `Quanto incomoda: ${NOT_INFORMED}.`
      : `Quanto incomoda: ${complaint.intensity} de 10.`,
  )

  const since = complaint.since ? sinceById.get(complaint.since)?.summaryPt : undefined
  lines.push(since ? `Começou ${since}.` : `Início: ${NOT_INFORMED}.`)

  lines.push(
    isBlank(complaint.tookMedicine)
      ? `Remédio tomado: ${NOT_INFORMED}.`
      : `Tomou remédio: ${complaint.tookMedicine!.trim()}.`,
  )

  lines.push(
    isBlank(card?.allergies)
      ? `Alergia: ${NOT_INFORMED}.`
      : `Alergia informada: ${card!.allergies!.trim()}.`,
  )

  return {
    communication: communicationLine(card),
    lines: lines.map(capitalize),
    redFlags: findRedFlags(complaint),
  }
}
