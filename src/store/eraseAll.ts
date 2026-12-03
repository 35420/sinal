import { useCard } from './card'
import { endSession } from './endSession'

/**
 * "Apagar tudo" (Meu cartão): apaga o cartão, a queixa, o histórico e o quadro.
 * Só a preferência de já ter visto as telas de boas-vindas continua.
 */
export function eraseAll() {
  endSession()
  useCard.getState().clear()
}
