import { useEffect, useId, useRef, useState } from 'react'
import { paths } from '../../app/routes'
import { useBackTo } from '../../app/useBackTo'
import { Button } from '../../components/Button'
import { EyeIcon, MicIcon, MoveIcon, PencilIcon } from '../../components/icons'
import { Notice } from '../../components/Notice'
import { PageLayout } from '../../components/PageLayout'
import {
  cancelListening,
  downloadPortuguese,
  listen,
  listenErrorCode,
  listenStatus,
  stopListening,
  type ListenErrorCode,
  type ListenStatus,
} from '../../lib/listen'
import { hasMovingLetter, spellPhrase, type SpelledLetter } from './fingerspell'

export const LISTEN_TITLE = 'Ouvir o profissional'

const errorMessages: Partial<Record<ListenErrorCode, string>> = {
  DENIED:
    'O microfone está bloqueado. Libere em Configurações, Aplicativos, SinalSaúde, Permissões. Ou escreva a frase.',
  NO_SPEECH: 'Não ouvi nada. Toque em Ouvir e fale perto do celular, ou escreva a frase.',
  NO_LANGUAGE:
    'Este celular ainda não tem o português para ouvir sem internet. Por enquanto, escreva a frase.',
  UNAVAILABLE: 'Este celular não consegue ouvir sem internet. Escreva a frase.',
  FAILED: 'Não consegui ouvir agora. Tente de novo, ou escreva a frase.',
}

/** Uma frase assim já é difícil para quem lê pouco português. */
const LONG_PHRASE = 12

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1)

function Letter({ letter }: { letter: SpelledLetter }) {
  if (!letter.hand)
    return (
      <span className="flex min-h-[5.5rem] items-center px-2 text-[2.5rem] font-bold">
        {letter.text}
      </span>
    )
  return (
    <span className="flex w-16 flex-col items-center">
      <span className="relative">
        {/* Decorativa: o leitor de tela já lê a palavra no título. */}
        <img src={`/alphabet/${letter.hand}.webp`} alt="" width={76} height={76} />
        {letter.moving && (
          <MoveIcon className="absolute top-0 right-0 rounded-full bg-attention p-0.5 text-[1.5rem] text-ink" />
        )}
      </span>
      <span className="text-xl leading-tight font-bold">{letter.text}</span>
    </span>
  )
}

/** O que o paciente vê: a frase bem grande e cada palavra com as mãos. */
function Shown({
  phrase,
  onEdit,
  onNew,
}: {
  phrase: string
  onEdit: () => void
  onNew: () => void
}) {
  const words = spellPhrase(phrase)
  return (
    <>
      <p data-testid="shown-phrase" className="text-[2.5rem] leading-tight font-bold break-words">
        {phrase}
      </p>
      {hasMovingLetter(words) && (
        <p className="flex items-center gap-3 rounded-2xl bg-attention p-3 text-ink">
          <MoveIcon className="shrink-0 text-[2rem]" />
          <span>
            Nas letras com este desenho, <strong>a mão se mexe</strong>. A foto mostra só a forma.
          </span>
        </p>
      )}
      {/* Palavras curtas ("o", "de") dividem a linha: menos tela para rolar. */}
      <ul aria-label="Palavra por palavra" className="flex flex-wrap gap-3">
        {words.map((word, i) => (
          <li key={i} className="max-w-full rounded-2xl border-2 border-line/40 bg-paper p-3">
            <h2 className="text-[2rem] leading-tight font-bold break-words">{word.text}</h2>
            {word.letters.some((letter) => letter.hand) && (
              <div aria-hidden="true" className="mt-2 flex flex-wrap gap-x-1 gap-y-3">
                {word.letters.map((letter, k) => (
                  <Letter key={k} letter={letter} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-3">
        <Button variant="primary" size="large" icon={<MicIcon />} onClick={onNew}>
          Nova frase
        </Button>
        <Button variant="neutral" icon={<PencilIcon />} onClick={onEdit}>
          Corrigir
        </Button>
      </div>
      <p className="text-muted">
        É português soletrado, não é tradução para Libras. Não substitui intérprete. Fotos das mãos:
        Gabriel Braga, “Libras - Brazilian Sign Language” (Kaggle), licença ODbL.
      </p>
    </>
  )
}

/**
 * O profissional fala (ou escreve) uma frase curta; o paciente vê a frase grande e as
 * mãos do alfabeto. O que o app ouviu SEMPRE passa pela conferência do profissional.
 * Nada é guardado: a frase some ao sair da tela.
 */
export function ListenPage() {
  const backTo = useBackTo(paths.home)
  const fieldId = useId()
  const [status, setStatus] = useState<ListenStatus | null>(null)
  const [listening, setListening] = useState(false)
  const [partial, setPartial] = useState('')
  const [heard, setHeard] = useState(false)
  const [error, setError] = useState<ListenErrorCode | null>(null)
  const [text, setText] = useState('')
  const [shown, setShown] = useState(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    void listenStatus().then((result) => {
      if (alive.current) setStatus(result)
    })
    return () => {
      alive.current = false
      void cancelListening()
    }
  }, [])

  const start = async () => {
    setError(null)
    setPartial('')
    setListening(true)
    try {
      const result = await listen((now) => {
        if (alive.current) setPartial(now)
      })
      if (!alive.current) return
      setText(capitalize(result.trim()))
      setHeard(true)
    } catch (problem) {
      const code = listenErrorCode(problem)
      if (alive.current && code !== 'CANCELED') setError(code)
    } finally {
      if (alive.current) setListening(false)
    }
  }

  const download = async () => {
    try {
      await downloadPortuguese()
      if (alive.current) setStatus('downloading')
    } catch {
      if (alive.current) setError('NO_LANGUAGE')
    }
  }

  if (shown) {
    return (
      <PageLayout title="O profissional disse" backTo={backTo}>
        <Shown
          phrase={text.trim()}
          onEdit={() => setShown(false)}
          onNew={() => {
            setText('')
            setHeard(false)
            setShown(false)
          }}
        />
      </PageLayout>
    )
  }

  const words = spellPhrase(text).length
  return (
    <PageLayout title={LISTEN_TITLE} backTo={backTo}>
      <p className="rounded-2xl bg-primary-soft px-4 py-3 text-xl">
        <strong>Para o profissional:</strong> diga uma frase curta, confira o texto e mostre a tela
        ao paciente.
      </p>

      {(status === 'ready' || status === 'unknown') &&
        (listening ? (
          <Button variant="urgent" size="large" onClick={() => void stopListening()}>
            Parar
          </Button>
        ) : (
          <>
            <Button variant="primary" size="large" icon={<MicIcon />} onClick={() => void start()}>
              Ouvir
            </Button>
            <p className="text-muted">
              O microfone só liga quando você toca em Ouvir. A voz vira texto dentro do celular: não
              é gravada nem enviada.
            </p>
          </>
        ))}
      {status === 'download' && (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-line/40 bg-paper p-4">
          <p>
            Para ouvir sem internet, o Android precisa baixar o português uma vez. Só o idioma é
            baixado; nada seu é enviado.
          </p>
          <Button variant="neutral" onClick={() => void download()}>
            Baixar o português
          </Button>
        </div>
      )}
      {status === 'downloading' && (
        <p role="status" className="rounded-2xl border-2 border-line/40 bg-paper p-4">
          O Android está baixando o português. Volte a esta tela daqui a alguns minutos. Enquanto
          isso, escreva a frase.
        </p>
      )}
      {status === 'unavailable' && (
        <Notice tone="info">
          Aqui o app não consegue ouvir sem internet, e a voz não pode sair do aparelho. Escreva a
          frase.
        </Notice>
      )}

      <div role="status" aria-live="polite">
        {listening && (
          <p className="rounded-2xl border-2 border-urgent bg-paper p-4 text-xl">
            <strong>Ouvindo…</strong> {partial}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="rounded-2xl bg-attention p-4 text-ink">
          {errorMessages[error] ?? errorMessages.FAILED}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor={fieldId} className="font-bold">
          Frase
        </label>
        <textarea
          id={fieldId}
          value={text}
          rows={3}
          readOnly={listening}
          autoComplete="off"
          onChange={(event) => setText(event.target.value)}
          className="w-full resize-y rounded-2xl border-2 border-line bg-paper p-3 text-title leading-snug"
        />
        {heard && text.trim() && (
          <p className="rounded-2xl bg-attention p-3 text-ink">
            <strong>Confira antes de mostrar.</strong> O app pode ouvir errado, principalmente nome
            de remédio, número e a palavra NÃO.
          </p>
        )}
        {words > LONG_PHRASE && (
          <p className="text-muted">
            Frase longa. Para quem lê pouco português, é melhor uma ideia por vez.
          </p>
        )}
      </div>

      <Button
        variant="confirm"
        size="large"
        icon={<EyeIcon />}
        disabled={words === 0 || listening}
        onClick={() => {
          setError(null)
          setShown(true)
        }}
      >
        Mostrar ao paciente
      </Button>
    </PageLayout>
  )
}
