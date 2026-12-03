import { useLocation } from 'react-router'

/** Estado de navegação com a tela de origem. Nunca vai para a URL. */
export type FromState = { from?: string } | null

/**
 * Para telas abertas de vários lugares (perguntas, quadro): o Voltar leva
 * para a tela de onde a pessoa veio, ou para `fallback`.
 */
export function useBackTo(fallback: string): string {
  const state = useLocation().state as FromState
  return typeof state?.from === 'string' && state.from.startsWith('/') ? state.from : fallback
}
