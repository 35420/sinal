import { useEffect, useState } from 'react'
import { Button } from '../../components/Button'
import { CheckIcon, SpeakerIcon } from '../../components/icons'
import { ToggleGroup } from '../../components/ToggleGroup'
import { NoVoiceError, speak, stopSpeaking } from '../../lib/speech'
import { buildPhrase } from './phrase'
import { SpellingPanel } from './SpellingPanel'
import type { useRecognizer } from './useRecognizer'

type Recognizer = ReturnType<typeof useRecognizer>

const percent = (value: number) => `${Math.round(value * 100)}%`

/** Certeza em palavras (o número da confiança parecia uma garantia). */
const certainty = (value: number) => (value >= 0.85 ? 'alta' : 'média')

function Choices({ recognizer, others }: { recognizer: Recognizer; others: string[] }) {
  return (
    <>
      {others.length > 0 && (
        <>
          <p className="mt-3 font-bold">Ou é…</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {others.map((label) => (
              <Button
                key={label}
                variant="neutral"
                onClick={() => recognizer.confirmPending(label)}
              >
                {label}
              </Button>
            ))}
          </div>
        </>
      )}
      <Button className="mt-2 w-full" variant="neutral" onClick={recognizer.rejectPending}>
        Nenhum destes
      </Button>
    </>
  )
}

function Result({ recognizer }: { recognizer: Recognizer }) {
  const { decision, candidates, confirmed } = recognizer
  if (confirmed) {
    return (
      <div className="rounded-2xl border-2 border-line bg-paper p-4">
        <p className="flex items-center gap-2 font-bold text-confirm">
          <CheckIcon /> Entrou na frase:
        </p>
        <p className="text-[2.5rem] leading-tight font-bold" data-testid="sign-confirmed">
          {confirmed}
        </p>
      </div>
    )
  }
  if (!decision) return null
  if (decision.kind === 'sign') {
    const others = candidates.map((c) => c.label).filter((label) => label !== decision.label)
    return (
      <div className="rounded-2xl border-2 border-line bg-paper p-4">
        <p className="text-muted">Parece ser:</p>
        <p className="text-[2.5rem] leading-tight font-bold" data-testid="sign-result">
          {decision.label}
        </p>
        <p>Certeza do app: {certainty(decision.confidence)}.</p>
        <p className="mt-3 text-title font-bold">Está certo?</p>
        <Button
          className="mt-2 w-full"
          variant="primary"
          icon={<CheckIcon />}
          onClick={() => recognizer.confirmPending(decision.label)}
        >
          Sim, é {decision.label}
        </Button>
        <Choices recognizer={recognizer} others={others} />
      </div>
    )
  }
  const suggestions = decision.kind === 'unsure' ? candidates.map((c) => c.label) : []
  if (suggestions.length > 0) {
    return (
      <div className="rounded-2xl border-2 border-line bg-attention p-4 text-ink">
        <p className="text-title font-bold" data-testid="sign-result">
          Não tenho certeza. Foi algum destes?
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {suggestions.map((label) => (
            <Button key={label} variant="neutral" onClick={() => recognizer.confirmPending(label)}>
              {label}
            </Button>
          ))}
        </div>
        <p className="mt-3">
          Se não foi, faça o sinal de novo, devagar, com o corpo e as mãos aparecendo.
        </p>
      </div>
    )
  }
  return (
    <div className="rounded-2xl border-2 border-line bg-attention p-4 text-ink">
      <p className="text-title font-bold" data-testid="sign-result">
        Não reconheci, tente novamente.
      </p>
      <p className="mt-1">
        {decision.kind === 'none'
          ? 'Não vi um sinal. Faça o sinal com as mãos aparecendo.'
          : 'Faça o sinal de novo, devagar, com o corpo e as mãos aparecendo.'}
      </p>
    </div>
  )
}

/** Fala a frase para o profissional ouvir, só com voz instalada no aparelho. */
function SpeakButton({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // Saiu da tela ou a frase mudou: para de falar a antiga.
  useEffect(() => () => void stopSpeaking(), [text])

  const toggle = async () => {
    setProblem(null)
    if (speaking) {
      await stopSpeaking()
      return
    }
    setSpeaking(true)
    try {
      await speak(text)
    } catch (error) {
      setProblem(
        error instanceof NoVoiceError
          ? 'Este aparelho não tem voz em português instalada. Mostre a frase na tela, ou instale uma voz em Configurações, Conversão de texto em voz.'
          : 'Não consegui falar agora. Mostre a frase na tela.',
      )
    } finally {
      setSpeaking(false)
    }
  }

  return (
    <>
      <Button variant="primary" size="large" icon={<SpeakerIcon />} onClick={() => void toggle()}>
        {speaking ? 'Parar de falar' : 'Falar a frase'}
      </Button>
      {problem && (
        <p role="alert" className="rounded-2xl bg-attention p-4 text-ink">
          {problem}
        </p>
      )}
    </>
  )
}

/** Reconhecimento: modo por botão ou automático, resultado e sequência de palavras. */
export function RecognitionPanel({ recognizer }: { recognizer: Recognizer }) {
  const { modelState, meta, mode, recording, words } = recognizer
  const [copied, setCopied] = useState(false)
  const phrase = buildPhrase(words)

  if (modelState === 'loading') {
    return <p role="status">Carregando o modelo de sinais…</p>
  }
  if (modelState !== 'ready' || !meta) {
    return (
      <p role="status" className="rounded-2xl border-2 border-line/40 bg-paper p-4">
        {modelState === 'not_trained'
          ? 'O modelo de sinais ainda não foi treinado nesta versão do app. Por enquanto, a tela só mostra os pontos.'
          : 'Não foi possível carregar o modelo de sinais.'}
      </p>
    )
  }

  const signs = meta.labels.filter((label) => label !== meta.noneLabel)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${phrase.sentence} (sinais: ${phrase.gloss})`)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section aria-labelledby="recognition-title" className="flex flex-col gap-4">
      <h2 id="recognition-title" className="sr-only">
        Reconhecer
      </h2>

      {/* Logo embaixo da câmera, para a pessoa ver sem rolar. Sempre no DOM: o leitor de
          tela anuncia o resultado quando ele muda. */}
      <div role="status" aria-atomic="true">
        <Result recognizer={recognizer} />
      </div>

      <ToggleGroup
        label="Como reconhecer"
        value={mode}
        onChange={recognizer.changeMode}
        options={[
          { value: 'manual', label: 'Botão' },
          { value: 'auto', label: 'Automático' },
          ...(recognizer.spelling.meta ? [{ value: 'letters' as const, label: 'Letras' }] : []),
        ]}
      />

      {mode === 'letters' ? (
        <SpellingPanel spelling={recognizer.spelling} onWord={recognizer.addSpelled} />
      ) : mode === 'manual' ? (
        recording ? (
          <Button variant="urgent" size="large" onClick={recognizer.stopRecording}>
            Parar
          </Button>
        ) : (
          <Button variant="primary" size="large" onClick={recognizer.startRecording}>
            Gravar sinal
          </Button>
        )
      ) : (
        <p>
          Levante as mãos, faça o sinal e <strong>abaixe os braços</strong>. O app percebe o começo
          e o fim sozinho.
        </p>
      )}

      {mode !== 'letters' && (
        <p role="status" className="sr-only">
          {recording ? 'Gravando. Faça o sinal.' : 'Pronto para o próximo sinal.'}
        </p>
      )}

      <div className="flex flex-col gap-3 border-t border-line/40 pt-4">
        <h3 className="text-title font-bold">Frase</h3>
        {words.length === 0 ? (
          <p className="text-muted" data-testid="sign-words">
            Nenhum sinal ainda.
          </p>
        ) : (
          <>
            <p
              className="text-[1.75rem] leading-snug font-bold break-words"
              data-testid="sign-phrase"
            >
              {phrase.sentence}
            </p>
            <p className="text-muted">
              Sinais: <span data-testid="sign-words">{phrase.gloss}</span>
            </p>
            <SpeakButton text={phrase.sentence} />
          </>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Button
            className="px-2! text-center"
            variant="neutral"
            disabled={words.length === 0}
            onClick={() => {
              setCopied(false)
              recognizer.removeLast()
            }}
          >
            Apagar
          </Button>
          <Button
            className="px-2! text-center"
            variant="neutral"
            disabled={words.length === 0}
            onClick={() => {
              setCopied(false)
              recognizer.clearWords()
            }}
          >
            Limpar
          </Button>
          <Button
            className="px-2! text-center"
            variant="neutral"
            disabled={words.length === 0}
            onClick={() => void copy()}
          >
            Copiar
          </Button>
        </div>
        {copied && (
          <p role="status" className="flex items-center gap-2 font-bold text-confirm">
            <CheckIcon /> Copiado.
          </p>
        )}
        <p className="text-muted">
          Experimental: confira cada sinal. O app não entende a expressão do rosto (pergunta ou NÃO
          com a cabeça) e só junta os sinais, sem acrescentar quem fez ou quando.
        </p>
      </div>

      <details>
        <summary className="cursor-pointer font-bold">
          Sinais que o app conhece ({signs.length})
        </summary>
        <p className="mt-2">{signs.join(', ')}.</p>
        <p className="mt-2 text-muted">
          Modelo treinado com: {meta.dataset}.{' '}
          {meta.accuracyByGroup
            ? `Com pessoas que não estavam no treino, acertou ${percent(meta.accuracyByGroup.known.top1)} em ${meta.accuracyByGroup.known.signs} sinais. Nos outros ${meta.accuracyByGroup.health.signs} (saúde), só ${percent(meta.accuracyByGroup.health.top1)} na primeira sugestão e ${percent(meta.accuracyByGroup.health.top3)} entre as três.`
            : meta.accuracyUnseenPeople === null
              ? 'Acerto com pessoas que não estavam no treino: ainda não medido.'
              : `Acurácia medida com pessoas que não estavam no treino: ${percent(meta.accuracyUnseenPeople)}.`}
          {recognizer.spelling.meta &&
            ` Letras: treinadas com ${recognizer.spelling.meta.dataset}. Em fotos de pessoas que não estavam no treino, acertou pelo menos ${percent(recognizer.spelling.meta.accuracyUnseenPeople)} das letras paradas.`}
          {recognizer.lastMs !== null && ` Último reconhecimento: ${recognizer.lastMs} ms.`}
        </p>
      </details>
    </section>
  )
}
