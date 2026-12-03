import { useBoard } from './board'
import { useComplaint } from './complaint'
import { useSession } from './session'

/**
 * "Encerrar atendimento": apaga queixa, histórico e quadro.
 * O cartão de saúde NÃO é apagado (só a pedido da pessoa, em Meu cartão).
 */
export function endSession() {
  useComplaint.getState().reset()
  useSession.getState().reset()
  useBoard.getState().reset()
}
