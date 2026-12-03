import { useId, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { paths, questionPath } from '../../app/routes'
import { useBackTo } from '../../app/useBackTo'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ChevronRightIcon, SearchIcon } from '../../components/icons'
import { PageLayout } from '../../components/PageLayout'
import { Pictogram } from '../../components/Pictogram'
import { questionById, questionCategories, questions, type Question } from '../../content'
import { formatTime, matchesSearch } from '../../lib/text'
import { answerLabels } from '../../lib/types'
import { endSession } from '../../store/endSession'
import { useSession } from '../../store/session'
import { AnswerBadge } from './AnswerBadge'

/** Estado passado para a tela da pergunta, para o Voltar funcionar bem. */
export type QuestionLinkState = { listFrom: string }

function QuestionLink({ question, listFrom }: { question: Question; listFrom: string }) {
  return (
    <Link
      to={questionPath(question.id)}
      state={{ listFrom } satisfies QuestionLinkState}
      className="flex min-h-16 items-center gap-3 rounded-2xl border-2 border-line bg-paper p-2 font-bold"
    >
      <Pictogram src={question.pictogram ?? undefined} size={48} />
      <span className="min-w-0 flex-1 break-words">{question.labelPt}</span>
      <ChevronRightIcon className="shrink-0 text-[1.5rem] text-muted" />
    </Link>
  )
}

function LastAnswer() {
  const last = useSession((s) => s.exchanges.at(-1))
  if (!last) return null
  const question = questionById.get(last.questionId)
  return (
    <section
      aria-labelledby="last-answer"
      className="flex flex-col gap-2 rounded-2xl border-2 border-primary bg-primary-soft p-4"
    >
      <h2 id="last-answer" className="font-bold">
        Última resposta ({formatTime(last.at)})
      </h2>
      <p className="text-xl">{question?.labelPt}</p>
      <AnswerBadge answer={last.answer} large />
    </section>
  )
}

function History() {
  const exchanges = useSession((s) => s.exchanges)
  return (
    <section aria-labelledby="history-title" className="flex flex-col gap-3">
      <h2 id="history-title" className="text-xl font-bold">
        Histórico
      </h2>
      {exchanges.length === 0 ? (
        <p>Nenhuma pergunta feita ainda.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {[...exchanges].reverse().map((exchange) => (
            <li
              key={`${exchange.at}-${exchange.questionId}`}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border-2 border-line/40 bg-paper p-3"
            >
              <span className="font-bold tabular-nums">{formatTime(exchange.at)}</span>
              <span className="min-w-0 flex-1">
                {questionById.get(exchange.questionId)?.labelPt}
              </span>
              <AnswerBadge answer={exchange.answer} />
              <span className="sr-only">Resposta: {answerLabels[exchange.answer]}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function QuestionsPage() {
  const backTo = useBackTo(paths.home)
  const navigate = useNavigate()
  const searchId = useId()
  const [query, setQuery] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const results = query.trim() ? questions.filter((q) => matchesSearch(q.labelPt, query)) : null

  return (
    <PageLayout title="Perguntas" backTo={backTo}>
      <p className="rounded-2xl bg-primary-soft px-4 py-3 text-xl">
        <strong>Para o profissional:</strong> toque na pergunta e mostre a tela ao paciente.
      </p>

      <LastAnswer />

      <div className="flex flex-col gap-2">
        <label htmlFor={searchId} className="font-bold">
          Buscar pergunta
        </label>
        <div className="flex items-center gap-2 rounded-xl border-2 border-line bg-paper px-3 focus-within:border-primary">
          <SearchIcon className="shrink-0 text-[1.5rem]" />
          <input
            id={searchId}
            type="search"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-12 w-full bg-transparent text-xl outline-none"
          />
        </div>
      </div>

      {results ? (
        <section aria-labelledby="results-title" className="flex flex-col gap-3">
          <h2 id="results-title" className="text-xl font-bold" aria-live="polite">
            {results.length === 0
              ? 'Nenhuma pergunta encontrada.'
              : `${results.length} ${results.length === 1 ? 'pergunta' : 'perguntas'}`}
          </h2>
          <ul className="flex flex-col gap-3">
            {results.map((question) => (
              <li key={question.id}>
                <QuestionLink question={question} listFrom={backTo} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        questionCategories.map((category) => (
          <section
            key={category.id}
            aria-labelledby={`cat-${category.id}`}
            className="flex flex-col gap-3"
          >
            <h2 id={`cat-${category.id}`} className="text-xl font-bold">
              {category.labelPt}
            </h2>
            <ul className="flex flex-col gap-3">
              {questions
                .filter((q) => q.category === category.id)
                .map((question) => (
                  <li key={question.id}>
                    <QuestionLink question={question} listFrom={backTo} />
                  </li>
                ))}
            </ul>
          </section>
        ))
      )}

      <History />

      <Button variant="urgent" onClick={() => setConfirmOpen(true)}>
        Encerrar atendimento
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        title="Encerrar atendimento?"
        confirmLabel="Sim, encerrar"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          endSession()
          setConfirmOpen(false)
          navigate(paths.home, { state: { ended: true } })
        }}
      >
        <p>Isso apaga a queixa, as respostas e o quadro deste atendimento.</p>
        <p className="mt-2">O seu cartão de saúde continua salvo.</p>
      </ConfirmDialog>
    </PageLayout>
  )
}
