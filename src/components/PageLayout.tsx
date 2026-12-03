import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { paths } from '../app/routes'
import { AlertIcon, ArrowLeftIcon } from './icons'
import { NavBarBackdrop } from './NavBarBackdrop'

const APP_NAME = 'SinalSaúde'

type PageLayoutProps = {
  title: string
  /** Destino do botão Voltar. Omitir na tela inicial. */
  backTo?: string
  /** Estado de navegação levado pelo Voltar (nunca vai para a URL). */
  backState?: unknown
  /** Ex.: { current: 1, total: 4 } mostra "Passo 1 de 4" e a barra de progresso. */
  step?: { current: number; total: number }
  /** Texto curto abaixo do título. */
  subtitle?: ReactNode
  /** Título só para o leitor de tela (tela em que o espaço é todo do conteúdo). */
  hideTitle?: boolean
  children: ReactNode
}

function StepProgress({ current, total }: { current: number; total: number }) {
  return (
    <div className="ml-auto flex flex-col items-end gap-1">
      <p className="font-bold whitespace-nowrap" aria-live="polite">
        Passo {current} de {total}
      </p>
      {/* Barras: forma (cheia/vazia) e cor, nunca só a cor. */}
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={[
              'h-2 w-6 rounded-full border-2',
              i < current ? 'border-primary bg-primary' : 'border-line bg-paper',
            ].join(' ')}
          />
        ))}
      </div>
    </div>
  )
}

function Brand() {
  return (
    <span className="flex items-center gap-2 text-xl font-bold">
      <img src="/logo.svg" alt="" width={36} height={36} className="rounded-lg" />
      {APP_NAME}
    </span>
  )
}

/**
 * Estrutura comum de todas as telas: barra superior fixa com Voltar sempre
 * no mesmo lugar (ou a marca, no início), progresso dos passos e título.
 * Ao abrir a tela, o foco vai para o título, para o leitor de tela anunciar
 * onde a pessoa está.
 */
export function PageLayout({
  title,
  backTo,
  backState,
  step,
  subtitle,
  hideTitle = false,
  children,
}: PageLayoutProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    headingRef.current?.focus()
  }, [title])

  return (
    <div className="flex min-h-dvh flex-col">
      <title>{title === APP_NAME ? APP_NAME : `${title} · ${APP_NAME}`}</title>
      <header className="sticky top-0 z-10 border-b border-line/40 bg-paper pt-(--safe-top) short:static">
        <div className="mx-auto flex min-h-16 w-full max-w-2xl flex-wrap items-center gap-3 px-4 py-2">
          {backTo !== undefined ? (
            <Link
              to={backTo}
              data-back
              state={backState}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-line bg-paper px-4 font-bold"
            >
              <ArrowLeftIcon className="text-[1.5rem]" />
              Voltar
            </Link>
          ) : (
            <Brand />
          )}
          {step && <StepProgress current={step.current} total={step.total} />}
          {backTo !== undefined && (
            // URGENTE em todas as telas internas: ninguém precisa voltar ao início
            // numa emergência. (A tela inicial já tem o botão grande.)
            <Link
              to={paths.urgent}
              // O Voltar da urgência traz a pessoa de volta para esta tela.
              state={{ from: pathname }}
              className="ml-auto inline-flex min-h-12 items-center gap-2 rounded-xl bg-urgent px-4 font-bold text-paper"
            >
              <AlertIcon className="text-[1.5rem]" />
              URGENTE
            </Link>
          )}
        </div>
      </header>

      <main
        id="main"
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pt-5 pb-[calc(2rem+var(--safe-bottom))]"
      >
        <div className={hideTitle ? 'sr-only' : 'flex flex-col gap-1'}>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-title font-bold break-words hyphens-auto"
          >
            {title}
          </h1>
          {subtitle && <p className="text-muted">{subtitle}</p>}
        </div>
        {children}
      </main>
      <NavBarBackdrop />
    </div>
  )
}
