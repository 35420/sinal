import { useLocation, useNavigate } from 'react-router'
import { paths } from '../../app/routes'

export const STEP_TOTAL = 4

const order = [
  paths.complaintWhere,
  paths.complaintWhat,
  paths.complaintIntensity,
  paths.complaintSince,
  paths.complaintReview,
] as const

type StepPath = (typeof order)[number]

/** Estado de navegação (não vai para a URL): veio da revisão para corrigir? */
export type StepState = { fromReview?: boolean } | null

/**
 * Decide para onde ir depois de cada passo. Se a pessoa veio da revisão
 * para corrigir algo, volta direto para a revisão.
 */
export function useStepFlow(current: StepPath) {
  const navigate = useNavigate()
  const location = useLocation()
  const fromReview = (location.state as StepState)?.fromReview === true
  const index = order.indexOf(current)

  const next = fromReview ? paths.complaintReview : (order[index + 1] ?? paths.complaintReview)
  const back = fromReview ? paths.complaintReview : (order[index - 1] ?? paths.home)

  return {
    step: { current: index + 1, total: STEP_TOTAL },
    back,
    goNext: () => navigate(next),
  }
}
