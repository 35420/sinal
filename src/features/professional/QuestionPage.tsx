import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { NotFoundPage } from '../../app/NotFoundPage'
import { paths } from '../../app/routes'
import type { FromState } from '../../app/useBackTo'
import { Button, LinkButton } from '../../components/Button'
import { PencilIcon, PersonIcon } from '../../components/icons'
import { Notice } from '../../components/Notice'
import { PageLayout } from '../../components/PageLayout'
import { VideoPlayer } from '../../components/VideoPlayer'
import { questionById } from '../../content'
import { answerLabels, type Answer } from '../../lib/types'
import { useSession } from '../../store/session'
import { answerStyles } from './answerStyles'
import type { QuestionLinkState } from './QuestionsPage'

const answersByKind: Record<'yesno' | 'instruction', Answer[]> = {
  yesno: ['yes', 'no', 'unknown', 'not_understood'],
  instruction: ['understood', 'not_understood'],
}

function AnswerButton({ answer, onClick }: { answer: Answer; onClick: () => void }) {
  const style = answerStyles[answer]
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl px-4 text-title font-bold shadow-sm',
        'cursor-pointer touch-manipulation active:brightness-90',
        style.className,
      ].join(' ')}
    >
      <span className="text-[2rem]">{style.icon}</span>
      {answerLabels[answer].toUpperCase()}
    </button>
  )
}

/** Opções quando o paciente não entendeu. */
function NotUnderstoodHelp({
  hasVideo,
  onRetry,
  onReplay,
  boardState,
  children,
}: {
  hasVideo: boolean
  onRetry: () => void
  onReplay: () => void
  boardState: FromState
  children: ReactNode
}) {
  const [showInterpreter, setShowInterpreter] = useState(false)
  const interpreterRef = useRef<HTMLDivElement>(null)

  // O botão "Pedir intérprete" some; o foco vai para a mensagem, para não se perder.
  useEffect(() => {
    if (showInterpreter) interpreterRef.current?.focus()
  }, [showInterpreter])

  return (
    <section aria-labelledby="help-title" className="flex flex-col gap-3">
      <h2 id="help-title" className="text-title font-bold">
        Vamos tentar de outro jeito
      </h2>

      {showInterpreter && (
        <div
          ref={interpreterRef}
          tabIndex={-1}
          className="rounded-2xl border-2 border-line bg-attention p-4 text-ink"
        >
          <p className="text-title font-bold">Por favor, chame um intérprete de Libras.</p>
          <p className="mt-2 text-xl">Se não houver, escreva ou desenhe para mim.</p>
        </div>
      )}

      {hasVideo && (
        <Button variant="primary" onClick={onReplay}>
          Ver vídeo de novo
        </Button>
      )}
      <LinkButton to={paths.board} state={boardState} variant="primary" icon={<PencilIcon />}>
        Escrever ou desenhar
      </LinkButton>
      {!showInterpreter && (
        <Button variant="neutral" onClick={() => setShowInterpreter(true)} icon={<PersonIcon />}>
          Pedir intérprete
        </Button>
      )}
      <Button variant="neutral" onClick={onRetry}>
        Tentar de novo
      </Button>
      {children}
    </section>
  )
}

export function QuestionPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const addExchange = useSession((s) => s.addExchange)
  const [needsHelp, setNeedsHelp] = useState(false)
  const [videoKey, setVideoKey] = useState(0)

  const question = questionById.get(id)
  if (!question) return <NotFoundPage />

  const listFrom = (location.state as QuestionLinkState | null)?.listFrom
  const listState: FromState = listFrom ? { from: listFrom } : null
  const backToList = () => navigate(paths.questions, { state: listState })

  const answer = (value: Answer) => {
    addExchange(question.id, value)
    if (value === 'not_understood') setNeedsHelp(true)
    else backToList()
  }

  return (
    <PageLayout title={question.labelPt} backTo={paths.questions} backState={listState}>
      <div key={videoKey}>
        <VideoPlayer item={question} />
      </div>

      {needsHelp ? (
        <NotUnderstoodHelp
          hasVideo={question.video.status !== 'pending'}
          onReplay={() => {
            setVideoKey((k) => k + 1)
            setNeedsHelp(false)
          }}
          onRetry={() => setNeedsHelp(false)}
          boardState={{ from: location.pathname }}
        >
          <Button variant="neutral" onClick={backToList}>
            Voltar às perguntas
          </Button>
        </NotUnderstoodHelp>
      ) : (
        <>
          <Notice tone="info">
            {question.kind === 'yesno'
              ? 'Toque na sua resposta.'
              : 'Toque em ENTENDI ou NÃO ENTENDI.'}
          </Notice>
          <div className="choice-grid">
            {answersByKind[question.kind].map((value) => (
              <AnswerButton key={value} answer={value} onClick={() => answer(value)} />
            ))}
          </div>
        </>
      )}
    </PageLayout>
  )
}
