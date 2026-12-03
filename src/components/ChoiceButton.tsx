import type { ReactNode } from 'react'
import { CheckIcon } from './icons'
import { Pictogram } from './Pictogram'

type ChoiceButtonProps = {
  label: string
  selected: boolean
  onClick: () => void
  pictogram?: string | null
  fallbackIcon?: ReactNode
}

/**
 * Botão de escolha com pictograma. Selecionado = fundo azul E selo com ✓
 * (nunca só a cor). O leitor de tela ouve "pressionado".
 */
export function ChoiceButton({
  label,
  selected,
  onClick,
  pictogram,
  fallbackIcon,
}: ChoiceButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={[
        '@container min-h-16 w-full rounded-2xl border-2 p-2 text-left font-bold',
        'cursor-pointer touch-manipulation active:brightness-95',
        selected
          ? 'border-primary bg-primary text-paper shadow-sm'
          : 'border-line bg-paper text-ink',
      ].join(' ')}
    >
      {/*
       * Largo: [pictograma | texto | selo] numa linha.
       * Estreito (celular pequeno ou zoom de 200%): pictograma e selo em cima,
       * texto na linha inteira embaixo. Assim a palavra nunca quebra letra por letra.
       */}
      <span className="grid grid-cols-[auto_1fr_auto] items-center gap-3 @max-[13rem]:grid-cols-[auto_1fr] @max-[13rem]:gap-2">
        <Pictogram src={pictogram ?? undefined} fallback={fallbackIcon} size={48} />
        <span className="min-w-0 break-words hyphens-auto @max-[13rem]:col-span-2 @max-[13rem]:row-start-2">
          {label}
        </span>
        {/* Selo: círculo vazio quando não marcado, círculo com ✓ quando marcado. */}
        <span
          aria-hidden="true"
          className={[
            'flex size-8 shrink-0 items-center justify-center justify-self-end rounded-full border-2',
            selected ? 'border-paper bg-paper text-primary' : 'border-line bg-paper',
          ].join(' ')}
        >
          {selected && <CheckIcon className="text-[1.25rem]" />}
        </span>
      </span>
    </button>
  )
}
