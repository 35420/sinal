import type { ReactNode } from 'react'
import { CheckIcon, QuestionIcon, XIcon } from '../../components/icons'
import type { Answer } from '../../lib/types'

/*
 * Cor + ícone + texto para cada resposta (nunca só a cor).
 * "Não" usa azul, não vermelho: no app o vermelho fica reservado à urgência.
 */
export const answerStyles: Record<Answer, { className: string; icon: ReactNode }> = {
  yes: { className: 'bg-confirm text-paper', icon: <CheckIcon /> },
  understood: { className: 'bg-confirm text-paper', icon: <CheckIcon /> },
  no: { className: 'bg-primary text-paper', icon: <XIcon /> },
  unknown: { className: 'bg-paper text-ink border-2 border-line', icon: <QuestionIcon /> },
  not_understood: {
    className: 'bg-attention text-ink border-2 border-line',
    icon: <QuestionIcon />,
  },
}
