import type { Symptom } from '../../content'

/**
 * Sintomas gerais e os da região marcada aparecem primeiro. Os demais ficam
 * logo abaixo, em "Outros": nada é escondido, para um alerta nunca sumir
 * por causa da região escolhida.
 */
export function splitByRegion(list: Symptom[], regionIds: string[]) {
  if (regionIds.length === 0) return { first: list, others: [] as Symptom[] }
  const first: Symptom[] = []
  const others: Symptom[] = []
  for (const symptom of list) {
    const relevant =
      symptom.regionIds.length === 0 || symptom.regionIds.some((id) => regionIds.includes(id))
    if (relevant) first.push(symptom)
    else others.push(symptom)
  }
  return { first, others }
}
