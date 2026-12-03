import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRightIcon } from './icons'

export type ButtonVariant = 'primary' | 'urgent' | 'confirm' | 'neutral'
export type ButtonSize = 'large' | 'normal'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-paper shadow-sm',
  urgent: 'bg-urgent text-paper shadow-sm',
  confirm: 'bg-confirm text-paper shadow-sm',
  // Fundo branco com borda visível: o botão neutro não depende só da cor.
  neutral: 'bg-paper text-ink border-2 border-line',
}

/** Fundo do quadrado do ícone: claro sobre cor, cinza sobre branco. */
const iconTileClasses: Record<ButtonVariant, string> = {
  primary: 'bg-paper/15',
  urgent: 'bg-paper/15',
  confirm: 'bg-paper/15',
  neutral: 'bg-surface',
}

const sizeClasses: Record<ButtonSize, string> = {
  // 64 px de altura mínima para os botões principais.
  large: 'min-h-16 px-3 py-3 text-title font-bold gap-4',
  // 48 px para os demais.
  normal: 'min-h-12 px-4 py-2 text-base font-bold gap-3',
}

function buttonClasses(variant: ButtonVariant, size: ButtonSize, extra = '') {
  return [
    // @container: ícone e seta somem quando o botão fica estreito (zoom, tela pequena).
    '@container inline-flex w-full items-center rounded-2xl text-left',
    'cursor-pointer select-none touch-manipulation',
    'active:brightness-90 disabled:cursor-not-allowed disabled:opacity-60',
    variantClasses[variant],
    sizeClasses[size],
    extra,
  ].join(' ')
}

type CommonProps = {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Ícone ou pictograma decorativo; o texto é quem nomeia o botão. */
  icon?: ReactNode
  /** Seta ">" no fim, para botões que levam a outra tela. */
  chevron?: boolean
  children: ReactNode
  className?: string
}

function Content({
  icon,
  size,
  variant,
  chevron,
  children,
}: {
  icon?: ReactNode
  size: ButtonSize
  variant: ButtonVariant
  chevron?: boolean
  children: ReactNode
}) {
  return (
    <>
      {icon &&
        (size === 'large' ? (
          <span
            className={`flex size-14 shrink-0 items-center justify-center rounded-xl text-[2rem] @max-[14rem]:hidden ${iconTileClasses[variant]}`}
          >
            {icon}
          </span>
        ) : (
          <span className="shrink-0 text-[1.5rem] @max-[10rem]:hidden">{icon}</span>
        ))}
      <span className="min-w-0 flex-1 break-words hyphens-auto @max-[14rem]:text-xl">
        {children}
      </span>
      {chevron && (
        <ChevronRightIcon className="shrink-0 text-[1.75rem] opacity-80 @max-[14rem]:hidden" />
      )}
    </>
  )
}

export function Button({
  variant = 'primary',
  size = 'normal',
  icon,
  chevron,
  children,
  className,
  type = 'button',
  ...rest
}: CommonProps & ComponentProps<'button'>) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} {...rest}>
      <Content icon={icon} size={size} variant={variant} chevron={chevron}>
        {children}
      </Content>
    </button>
  )
}

export function LinkButton({
  to,
  state,
  variant = 'primary',
  size = 'normal',
  icon,
  chevron,
  children,
  className,
}: CommonProps & { to: string; state?: unknown }) {
  return (
    <Link to={to} state={state} className={buttonClasses(variant, size, className)}>
      <Content icon={icon} size={size} variant={variant} chevron={chevron}>
        {children}
      </Content>
    </Link>
  )
}
