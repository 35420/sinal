import { regionById, symptomById, symptoms } from '../content'
import type { Complaint } from './types'

/**
 * Alertas que dependem de sintoma + região (seção 5).
 * Ex.: "dor" sozinha não é alerta, mas "dor" + "peito" é.
 */
const combinationRules: { symptomId: string; regionId: string }[] = [
  { symptomId: 'pain', regionId: 'chest' },
]

/**
 * Todos os alertas da seção 5, para a tela de urgência:
 * sintomas de alerta + combinações (ex.: "Dor no peito").
 */
export const alertOptions: { id: string; labelPt: string; pictogram: string | null }[] = [
  ...combinationRules.flatMap((rule) => {
    const symptom = symptomById.get(rule.symptomId)
    const region = regionById.get(rule.regionId)
    return symptom && region
      ? [
          {
            id: `${rule.symptomId}__${rule.regionId}`,
            labelPt: `${symptom.summaryPt} ${region.inPt}`,
            pictogram: region.pictogram,
          },
        ]
      : []
  }),
  ...symptoms
    .filter((s) => s.redFlag)
    .map((s) => ({ id: s.id, labelPt: s.summaryPt, pictogram: s.pictogram })),
]

/**
 * Lista, em texto, os sintomas de alerta marcados.
 * O app NÃO classifica risco: só avisa que um sintoma da lista foi marcado.
 */
export function findRedFlags(complaint: Pick<Complaint, 'symptomIds' | 'regionIds'>): string[] {
  const found: string[] = []

  for (const id of complaint.symptomIds) {
    const symptom = symptomById.get(id)
    if (symptom?.redFlag) found.push(symptom.summaryPt)
  }

  for (const rule of combinationRules) {
    if (
      complaint.symptomIds.includes(rule.symptomId) &&
      complaint.regionIds.includes(rule.regionId)
    ) {
      const symptom = symptomById.get(rule.symptomId)
      const region = regionById.get(rule.regionId)
      if (symptom && region) found.push(`${symptom.summaryPt} ${region.inPt}`)
    }
  }

  return found
}
