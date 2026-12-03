import type { ReactNode } from 'react'
import { InfoIcon } from './icons'

type NoticeProps = {
  children: ReactNode
  tone?: 'attention' | 'info'
}

/** Aviso fixo. Nunca some sozinho (seção 7). Ícone + texto, não só cor. */
export function Notice({ children, tone = 'attention' }: NoticeProps) {
  const toneClass =
    tone === 'attention'
      ? 'bg-attention text-ink border-2 border-ink/20'
      : 'bg-paper text-ink border-2 border-line/40 border-l-8 border-l-primary'
  return (
    <div role="note" className={`@container flex gap-3 rounded-2xl p-4 ${toneClass}`}>
      <InfoIcon className="mt-0.5 shrink-0 text-[1.5rem] @max-[12rem]:hidden" />
      <div className="min-w-0 break-words hyphens-auto">{children}</div>
    </div>
  )
}

export const SAFETY_NOTICE =
  'Este app não substitui intérprete, profissional de saúde nem serviço de emergência. Ele não faz diagnóstico.'
