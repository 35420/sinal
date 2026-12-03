import type { ReactNode } from 'react'
import { paths } from '../../app/routes'
import { LinkButton } from '../../components/Button'
import { AlertIcon, EyeIcon, HandIcon, PencilIcon, QuestionIcon } from '../../components/icons'
import { PageLayout } from '../../components/PageLayout'
import { buildSummary } from '../../lib/summary'
import { useCard } from '../../store/card'
import { useComplaint } from '../../store/complaint'

const instructions: { text: string; icon: ReactNode }[] = [
  { text: 'Olhe para mim.', icon: <EyeIcon /> },
  { text: 'Não precisa gritar.', icon: <HandIcon /> },
  { text: 'Use os botões para perguntar.', icon: <QuestionIcon /> },
]

/**
 * Tela que o paciente vira para o profissional. Texto grande (28 px),
 * frases curtas. O app não classifica risco: só avisa se um sintoma de
 * alerta foi marcado.
 */
export function ProfessionalPage() {
  const complaint = useComplaint()
  const card = useCard((s) => s.card)
  // Alergia e forma de comunicação vêm do cartão. Sem cartão: "não informado" e Libras.
  const summary = buildSummary(complaint, card ?? undefined)

  return (
    <PageLayout title={summary.communication} backTo={paths.complaintReview}>
      <ul className="flex flex-col gap-3 rounded-2xl bg-primary-soft p-4 text-xl font-bold">
        {instructions.map(({ text, icon }) => (
          <li key={text} className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-[1.5rem] text-paper">
              {icon}
            </span>
            {text}
          </li>
        ))}
      </ul>

      {summary.redFlags.length > 0 && (
        <div className="flex gap-3 rounded-2xl bg-urgent p-4 text-paper shadow-sm">
          <AlertIcon className="mt-1 shrink-0 text-[2rem]" />
          <div>
            <p className="text-title font-bold">Sintoma de alerta marcado: avalie agora.</p>
            <p className="mt-1 text-xl">Marcado: {summary.redFlags.join(', ')}.</p>
          </div>
        </div>
      )}

      {card?.name && (
        // Aparelho compartilhado: deixa claro de quem é o cartão (alergia, comunicação).
        <p className="text-xl">
          Dados do cartão de: <strong>{card.name}</strong>. Confirme com a pessoa.
        </p>
      )}

      <section
        aria-labelledby="summary-title"
        className="flex flex-col gap-3 rounded-2xl border-2 border-line/40 bg-paper p-4"
      >
        <h2 id="summary-title" className="font-bold text-muted">
          O que estou sentindo
        </h2>
        <div
          className="flex flex-col divide-y-2 divide-surface text-title leading-snug"
          data-testid="summary"
        >
          {summary.lines.map((line) => (
            <p key={line} className="py-2 first:pt-0 last:pb-0">
              {line}
            </p>
          ))}
        </div>
        <p className="text-muted">Resumo feito pelo paciente no app. Não é diagnóstico.</p>
      </section>

      <nav aria-label="Próximos passos" className="mt-auto">
        <ul className="grid grid-cols-2 gap-3">
          <li className="col-span-2">
            <LinkButton
              to={paths.questions}
              state={{ from: paths.professional }}
              size="large"
              icon={<QuestionIcon />}
              chevron
            >
              Fazer perguntas
            </LinkButton>
          </li>
          <li>
            <LinkButton
              to={paths.board}
              state={{ from: paths.professional }}
              variant="neutral"
              icon={<PencilIcon />}
            >
              Escrever
            </LinkButton>
          </li>
          <li>
            <LinkButton to={paths.complaintReview} variant="neutral">
              Corrigir
            </LinkButton>
          </li>
        </ul>
      </nav>
    </PageLayout>
  )
}
