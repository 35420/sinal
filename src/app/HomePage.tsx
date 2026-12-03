import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Button, LinkButton } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import {
  AlertIcon,
  BodyIcon,
  CardIcon,
  ChevronRightIcon,
  HandIcon,
  InfoIcon,
  MicIcon,
  PencilIcon,
  QuestionIcon,
  ScaleIcon,
} from '../components/icons'
import { Notice, SAFETY_NOTICE } from '../components/Notice'
import { PageLayout } from '../components/PageLayout'
import { eraseAll } from '../store/eraseAll'
import { useSettings } from '../store/settings'
import { useSettingsHydrated } from '../store/useSettingsHydrated'
import { paths } from './routes'

const secondaryLinks = [
  { to: paths.listen, label: 'Ouvir o profissional', icon: <MicIcon /> },
  { to: paths.board, label: 'Escrever ou desenhar', icon: <PencilIcon /> },
  { to: paths.rights, label: 'Meus direitos', icon: <ScaleIcon /> },
  { to: paths.signs, label: 'Reconhecer sinais', icon: <HandIcon /> },
  { to: paths.about, label: 'Sobre', icon: <InfoIcon /> },
]

export const HOME_TITLE = 'O que você precisa?'

export function HomePage() {
  const state = useLocation().state as { ended?: boolean; erased?: boolean } | null
  const ended = state?.ended === true
  const erased = state?.erased === true
  const onboardingDone = useSettings((s) => s.onboardingDone)
  const hydrated = useSettingsHydrated()
  const navigate = useNavigate()
  const [confirmErase, setConfirmErase] = useState(false)

  // Primeiro acesso: mostra as boas-vindas (com Pular e URGENTE sempre visíveis).
  if (hydrated && !onboardingDone) return <Navigate to={paths.welcome} replace />

  return (
    <PageLayout title={HOME_TITLE}>
      {ended && (
        <Notice tone="info">
          Atendimento encerrado. A queixa e as respostas foram apagadas. O cartão continua salvo.
        </Notice>
      )}

      {erased && (
        <Notice tone="info">Tudo foi apagado deste celular: cartão, queixa e respostas.</Notice>
      )}

      <nav aria-label="Ações principais">
        <ul className="flex flex-col gap-3">
          <li>
            <LinkButton
              to={paths.urgent}
              variant="urgent"
              size="large"
              icon={<AlertIcon />}
              chevron
              className="min-h-20"
            >
              URGENTE
            </LinkButton>
          </li>
          <li>
            <LinkButton to={paths.complaintWhere} size="large" icon={<BodyIcon />} chevron>
              Explicar o que sinto
            </LinkButton>
          </li>
          <li>
            <LinkButton to={paths.questions} size="large" icon={<QuestionIcon />} chevron>
              Responder perguntas
            </LinkButton>
          </li>
          <li>
            <LinkButton to={paths.card} size="large" icon={<CardIcon />} chevron>
              Meu cartão
            </LinkButton>
          </li>
        </ul>
      </nav>

      <nav aria-label="Mais opções">
        <ul className="divide-y-2 divide-surface overflow-hidden rounded-2xl border-2 border-line/40 bg-paper">
          {secondaryLinks.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                className="@container flex min-h-14 items-center gap-3 px-4 py-2 font-bold active:bg-surface"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-[1.5rem] @max-[13rem]:hidden">
                  {link.icon}
                </span>
                <span className="min-w-0 flex-1 break-words hyphens-auto">{link.label}</span>
                <ChevronRightIcon className="shrink-0 text-[1.5rem] text-muted @max-[13rem]:hidden" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <footer className="mt-auto flex flex-col gap-3">
        {/* Sempre à vista: num celular ou tablet compartilhado, quem terminou apaga
            os próprios dados antes do próximo paciente. */}
        <Button variant="neutral" onClick={() => setConfirmErase(true)}>
          Apagar meus dados deste aparelho
        </Button>
        <Notice tone="info">{SAFETY_NOTICE}</Notice>
      </footer>

      <ConfirmDialog
        open={confirmErase}
        title="Apagar tudo?"
        confirmLabel="Sim, apagar tudo"
        onCancel={() => setConfirmErase(false)}
        onConfirm={() => {
          eraseAll()
          setConfirmErase(false)
          void navigate(paths.home, { replace: true, state: { erased: true } })
        }}
      >
        <p>Isso apaga o cartão, a queixa, as respostas e o quadro deste aparelho.</p>
        <p className="mt-2 font-bold">Não dá para desfazer.</p>
      </ConfirmDialog>
    </PageLayout>
  )
}
