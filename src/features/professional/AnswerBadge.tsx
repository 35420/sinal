import { answerLabels, type Answer } from '../../lib/types'
import { answerStyles } from './answerStyles'

export function AnswerBadge({ answer, large = false }: { answer: Answer; large?: boolean }) {
  const style = answerStyles[answer]
  return (
    <span
      aria-hidden={large ? undefined : true}
      className={[
        'inline-flex w-fit items-center gap-2 rounded-lg font-bold',
        large ? 'px-4 py-2 text-title' : 'px-3 py-1',
        style.className,
      ].join(' ')}
    >
      {style.icon}
      {answerLabels[answer].toUpperCase()}
    </span>
  )
}
