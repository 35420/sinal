import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { paths } from '../../app/routes'
import { Button } from '../../components/Button'
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BodyIcon,
  CardIcon,
  CheckIcon,
  LockIcon,
  PhoneIcon,
  XIcon,
} from '../../components/icons'
import { VideoPlayer } from '../../components/VideoPlayer'
import { appMediaById } from '../../content'
import { useSettings } from '../../store/settings'
import { NavBarBackdrop } from '../../components/NavBarBackdrop'

/*
 * Cenas: pequenas ilustrações montadas com peças do próprio app, para mostrar
 * (não só dizer) o que cada tela explica. São decorativas (aria-hidden):
 * o título diz a mesma coisa em texto.
 */

function Chip({ children, selected = false }: { children: ReactNode; selected?: boolean }) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full border-2 px-3 py-1 text-base font-bold',
        selected ? 'border-primary bg-primary text-paper' : 'border-line bg-paper text-ink',
      ].join(' ')}
    >
      {selected && <CheckIcon className="text-[1rem]" />}
      {children}
    </span>
  )
}

function BigIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-24 items-center justify-center rounded-full bg-primary text-[3.5rem] text-paper shadow-sm">
      {children}
    </span>
  )
}

function SceneExplain() {
  return (
    <>
      <BigIcon>
        <BodyIcon />
      </BigIcon>
      <div className="flex flex-wrap justify-center gap-2">
        <Chip selected>Peito</Chip>
        <Chip selected>Dor</Chip>
        <Chip>8 de 10</Chip>
      </div>
    </>
  )
}

function SceneShow() {
  return (
    <div className="w-full max-w-64 rounded-2xl border-2 border-line/40 bg-paper p-3 text-left shadow-sm">
      <p className="font-bold">Sou surdo(a). Uso Libras.</p>
      <p className="mt-1 text-muted">Dor no peito. Quanto incomoda: 8 de 10.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <span className="flex items-center justify-center gap-1 rounded-lg bg-confirm py-1 font-bold text-paper">
          <CheckIcon className="text-[1rem]" /> SIM
        </span>
        <span className="flex items-center justify-center gap-1 rounded-lg bg-primary py-1 font-bold text-paper">
          <XIcon className="text-[1rem]" /> NÃO
        </span>
      </div>
    </div>
  )
}

function ScenePrivate() {
  return (
    <div className="relative">
      <BigIcon>
        <PhoneIcon />
      </BigIcon>
      <span className="absolute -right-2 -bottom-2 flex size-11 items-center justify-center rounded-full border-4 border-primary-soft bg-confirm text-[1.4rem] text-paper">
        <LockIcon />
      </span>
    </div>
  )
}

function SceneCard() {
  return (
    <div className="w-full max-w-64 rounded-2xl border-2 border-line/40 bg-paper p-3 text-left shadow-sm">
      <div className="flex items-center gap-2 font-bold">
        <CardIcon className="text-[1.5rem] text-primary" /> Meu cartão
      </div>
      <div className="mt-3 flex flex-col gap-2">
        <span className="h-3 w-3/4 rounded-full bg-surface" />
        <span className="h-3 w-1/2 rounded-full bg-surface" />
        <span className="h-3 w-2/3 rounded-full bg-surface" />
      </div>
    </div>
  )
}

type Slide = { mediaId: string; scene: ReactNode; text: string }

const slides: Slide[] = [
  {
    mediaId: 'welcome_1',
    scene: <SceneExplain />,
    text: 'Este app ajuda você a explicar o que sente.',
  },
  {
    mediaId: 'welcome_2',
    scene: <SceneShow />,
    text: 'Mostre a tela ao profissional de saúde. Ele usa os botões para perguntar.',
  },
  {
    mediaId: 'welcome_3',
    scene: <ScenePrivate />,
    text: 'Seus dados ficam só neste celular.',
  },
]

/** Bolinhas de progresso: a atual é mais longa e cheia (forma + cor). */
function Dots({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex gap-2" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={[
              'h-3 rounded-full border-2 transition-all',
              i === current
                ? 'w-8 border-primary bg-primary'
                : i < current
                  ? 'w-3 border-primary bg-primary'
                  : 'w-3 border-line bg-paper',
            ].join(' ')}
          />
        ))}
      </div>
      <p className="font-bold text-muted" aria-live="polite">
        {current + 1} de {total}
      </p>
    </div>
  )
}

/**
 * Primeiro acesso: 3 telas (ilustração, vídeo em Libras e frase curta).
 * "Pular" sempre visível. URGENTE também, para quem abre o app numa emergência.
 * No fim, oferece preencher o cartão.
 */
export function WelcomePage() {
  const navigate = useNavigate()
  const setOnboardingDone = useSettings((s) => s.setOnboardingDone)
  const [index, setIndex] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const isOffer = index === slides.length
  const slide = slides[index]
  const media = slide ? appMediaById.get(slide.mediaId) : undefined

  useEffect(() => {
    headingRef.current?.focus()
  }, [index])

  const finish = (to: string) => {
    setOnboardingDone(true)
    navigate(to, { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <title>Boas-vindas · SinalSaúde</title>
      <header className="sticky top-0 z-10 border-b border-line/40 bg-paper pt-(--safe-top) short:static">
        <div className="mx-auto flex min-h-16 w-full max-w-2xl flex-wrap items-center gap-2 px-4 py-2">
          <span className="flex items-center gap-2 text-xl font-bold">
            <img src="/logo.svg" alt="" width={36} height={36} className="rounded-lg" />
            {/* Em tela estreita fica só o logo; o nome continua para o leitor de tela. */}
            <span className="max-[420px]:sr-only">SinalSaúde</span>
          </span>
          <div className="ml-auto flex gap-2">
            <Link
              to={paths.urgent}
              onClick={() => setOnboardingDone(true)}
              className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-urgent px-3 font-bold text-paper"
            >
              <AlertIcon className="text-[1.25rem]" />
              URGENTE
            </Link>
            <button
              type="button"
              onClick={() => finish(paths.home)}
              className="inline-flex min-h-12 items-center rounded-xl border-2 border-line bg-paper px-4 font-bold"
            >
              Pular
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pt-5">
        <div
          aria-hidden="true"
          className="flex min-h-56 flex-col items-center justify-center gap-4 rounded-3xl bg-primary-soft p-6 text-center"
        >
          {isOffer ? <SceneCard /> : slide?.scene}
        </div>

        {!isOffer && <Dots current={index} total={slides.length} />}

        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-center text-title font-bold break-words hyphens-auto"
        >
          {isOffer ? 'Quer preencher seu cartão de saúde agora?' : slide?.text}
        </h1>

        {isOffer ? (
          <p className="text-center text-xl">
            Ele ajuda o profissional e quem ligar para o 192. Pode fazer depois, com ajuda.
          </p>
        ) : (
          media && <VideoPlayer key={media.id} item={media} />
        )}

        <div className="sticky bottom-0 z-10 -mx-4 mt-auto flex flex-col gap-3 border-t border-line/40 bg-paper px-4 pt-3 pb-[max(0.75rem,var(--safe-bottom))] short:static">
          {isOffer ? (
            <>
              <Button
                variant="confirm"
                size="large"
                icon={<CardIcon />}
                onClick={() => finish(paths.card)}
              >
                Preencher cartão
              </Button>
              <Button variant="neutral" onClick={() => finish(paths.home)}>
                Agora não
              </Button>
            </>
          ) : (
            <div className="flex gap-3">
              {index > 0 && (
                <Button
                  variant="neutral"
                  icon={<ArrowLeftIcon />}
                  data-back
                  onClick={() => setIndex((i) => i - 1)}
                  className="w-32! shrink-0 justify-center"
                >
                  Voltar
                </Button>
              )}
              <Button
                variant="confirm"
                size="large"
                icon={<ArrowRightIcon />}
                onClick={() => setIndex((i) => i + 1)}
              >
                Continuar
              </Button>
            </div>
          )}
        </div>
      </main>
      <NavBarBackdrop />
    </div>
  )
}
