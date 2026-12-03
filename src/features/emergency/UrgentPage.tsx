import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { paths } from '../../app/routes'
import { useBackTo } from '../../app/useBackTo'
import { ChoiceButton } from '../../components/ChoiceButton'
import { AlertIcon, ArrowLeftIcon, ChevronRightIcon, InfoIcon } from '../../components/icons'
import { alertOptions } from '../../lib/redFlags'
import { joinPt, NOT_INFORMED } from '../../lib/summary'
import { useLightStatusBarIcons } from '../../lib/statusBar'
import { useCard } from '../../store/card'
import { NavBarBackdrop } from '../../components/NavBarBackdrop'

type View = 'main' | 'alerts' | 'call'

export const URGENT_MESSAGE = 'SOU SURDO(A). PRECISO DE AJUDA.'

/** Vibração é só reforço: nem todo aparelho tem (o iPhone não oferece no navegador). */
function vibrate() {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([300, 150, 300])
    }
  } catch {
    // Sem vibração: nada a fazer.
  }
}

const whiteButton =
  'flex min-h-16 w-full items-center gap-3 rounded-2xl bg-paper px-4 py-3 text-left text-title font-bold text-ink shadow-sm active:brightness-95'

/**
 * Tela de urgência. Fundo vermelho em tela cheia, mensagem grande para
 * qualquer pessoa ver. Nada aqui é salvo: as escolhas somem ao sair.
 */
export function UrgentPage() {
  useLightStatusBarIcons()
  const backTo = useBackTo(paths.home)
  const card = useCard((s) => s.card)
  const [view, setView] = useState<View>('main')
  const [selected, setSelected] = useState<string[]>([])
  const subHeadingRef = useRef<HTMLHeadingElement>(null)
  const mainHeadingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    vibrate()
  }, [])

  // Ao trocar de parte, o foco vai para o título dela (leitor de tela).
  useEffect(() => {
    if (view === 'main') mainHeadingRef.current?.focus()
    else subHeadingRef.current?.focus()
  }, [view])

  const selectedLabels = alertOptions.filter((a) => selected.includes(a.id)).map((a) => a.labelPt)
  const toggle = (id: string) =>
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  return (
    <div className="flex min-h-dvh flex-col bg-urgent text-paper">
      <title>Urgente · SinalSaúde</title>
      <header className="mx-auto flex w-full max-w-2xl items-center px-4 pt-[calc(0.75rem+var(--safe-top))]">
        {view === 'main' ? (
          <Link
            to={backTo}
            data-back
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-paper px-4 font-bold"
          >
            <ArrowLeftIcon className="text-[1.5rem]" />
            Voltar
          </Link>
        ) : (
          <button
            type="button"
            data-back
            onClick={() => setView('main')}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-paper px-4 font-bold"
          >
            <ArrowLeftIcon className="text-[1.5rem]" />
            Voltar
          </button>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pt-4 pb-[calc(2rem+var(--safe-bottom))]">
        <div className="flex items-start gap-3">
          <AlertIcon className="mt-1 shrink-0 text-[2.75rem] @max-[12rem]:hidden" />
          <h1
            ref={mainHeadingRef}
            tabIndex={-1}
            className="text-[2.25rem] leading-tight font-bold break-words hyphens-auto focus:outline-none"
          >
            {URGENT_MESSAGE}
          </h1>
        </div>

        {selectedLabels.length > 0 && view !== 'alerts' && (
          <p className="rounded-2xl border-2 border-paper p-4 text-title font-bold">
            Estou com: {joinPt(selectedLabels.map((l) => l.toLowerCase()))}.
          </p>
        )}

        {view === 'main' && (
          <nav aria-label="O que fazer" className="flex flex-col gap-3">
            <button type="button" className={whiteButton} onClick={() => setView('alerts')}>
              <span className="flex-1">Mostrar o que sinto</span>
              <ChevronRightIcon className="shrink-0 text-[1.75rem]" />
            </button>
            <button type="button" className={whiteButton} onClick={() => setView('call')}>
              <span className="flex-1">Pedir para alguém ligar 192</span>
              <ChevronRightIcon className="shrink-0 text-[1.75rem]" />
            </button>
          </nav>
        )}

        {view === 'alerts' && (
          <section aria-labelledby="alerts-title" className="flex flex-col gap-3">
            <h2
              id="alerts-title"
              ref={subHeadingRef}
              tabIndex={-1}
              className="text-title font-bold focus:outline-none"
            >
              O que você sente?
            </h2>
            <ul className="choice-grid">
              {alertOptions.map((option) => (
                <li key={option.id}>
                  <ChoiceButton
                    label={option.labelPt}
                    pictogram={option.pictogram}
                    selected={selected.includes(option.id)}
                    onClick={() => toggle(option.id)}
                  />
                </li>
              ))}
            </ul>
            <button type="button" className={whiteButton} onClick={() => setView('main')}>
              <span className="flex-1">Pronto</span>
            </button>
          </section>
        )}

        {view === 'call' && (
          <section aria-labelledby="call-title" className="flex flex-col gap-4">
            <div className="rounded-2xl bg-paper p-4 text-ink">
              <h2
                id="call-title"
                ref={subHeadingRef}
                tabIndex={-1}
                className="text-title font-bold focus:outline-none"
              >
                Por favor, ligue para o SAMU: 192.
              </h2>
              <p className="mt-2 text-xl">Sou surdo(a) e não consigo falar ao telefone.</p>
              <dl className="mt-4 flex flex-col gap-2 text-xl">
                {(
                  [
                    ['Nome', card?.name],
                    ['Endereço', card?.address],
                    ['Alergias', card?.allergies],
                    ['Sinto', selectedLabels.length ? joinPt(selectedLabels) : undefined],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="inline font-bold">{label}: </dt>
                    <dd className="inline break-words">{value ?? NOT_INFORMED}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <a
              href="tel:192"
              className="flex min-h-16 items-center justify-center rounded-2xl border-4 border-paper bg-ink px-4 text-title font-bold text-paper"
            >
              Ligar 192
            </a>

            {!card && (
              <p className="rounded-2xl border-2 border-paper p-4">
                Dica: preencha{' '}
                <Link to={paths.card} className="font-bold underline">
                  Meu cartão
                </Link>{' '}
                para mostrar nome e endereço aqui.
              </p>
            )}

            <div className="flex gap-3 rounded-2xl bg-attention p-4 text-ink">
              <InfoIcon className="mt-0.5 shrink-0 text-[1.5rem]" />
              <p>
                Em Porto Alegre, o SAMU aceita pedido por texto no app Chamar 192 (precisa de
                cadastro antes). Confira antes se vale na sua cidade.
              </p>
            </div>
          </section>
        )}
      </main>
      <NavBarBackdrop className="bg-urgent" />
    </div>
  )
}
