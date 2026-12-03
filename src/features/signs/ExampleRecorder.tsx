import { useEffect, useId, useState } from 'react'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { CheckIcon } from '../../components/icons'
import { ToggleGroup } from '../../components/ToggleGroup'
import {
  addExample,
  clearExamples,
  compactFrames,
  exportExamples,
  loadExamples,
  removeExample,
  type ExampleRef,
} from './examples'
import { GUIDED_SIGNS, guidedStep, REPETITIONS } from './guided'
import type { useRecognizer } from './useRecognizer'

type Recognizer = ReturnType<typeof useRecognizer>

/** Alfabeto manual: as letras com movimento só vão ser aprendidas com gravações. */
const LETTERS = [...'ABCÇDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => `Letra ${letter}`)

/** Exemplo com menos quadros que isto não tem sinal suficiente. */
const MIN_FRAMES = 8

/**
 * Modo "gravar exemplos" (só no APK de teste): grava os PONTOS de alguém fazendo
 * um sinal, para treinar o modelo com mais pessoas. Nada de imagem.
 * Guiado: o app passa pelos sinais que mais faltam, um por um, e continua de onde parou.
 */
export function ExampleRecorder({
  recognizer,
  cameraOn,
  open,
  onToggle,
}: {
  recognizer: Recognizer
  cameraOn: boolean
  open: boolean
  onToggle: (open: boolean) => void
}) {
  const ids = { person: useId(), sign: useId(), consent: useId() }
  const signs = (recognizer.meta?.labels ?? []).filter((l) => l !== recognizer.meta?.noneLabel)
  const guided = GUIDED_SIGNS.filter((sign) => signs.includes(sign))
  const [person, setPerson] = useState('')
  const [consent, setConsent] = useState(false)
  const [started, setStarted] = useState(false)
  const [mode, setMode] = useState<'guided' | 'free'>('guided')
  const [chosen, setChosen] = useState(signs[0] ?? '')
  const [skipped, setSkipped] = useState<string[]>([])
  const [capturing, setCapturing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [examples, setExamples] = useState<ExampleRef[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    loadExamples()
      .then(setExamples)
      .catch(() => setMessage('Não consegui ler os exemplos guardados.'))
  }, [])

  const code = person.trim().toUpperCase()
  const mine = examples.filter((e) => e.pessoa === code)
  const step = guidedStep(
    guided,
    mine.map((e) => e.sinal),
    skipped,
  )
  const sign = mode === 'guided' ? step.sign : chosen
  const last = mine.at(-1)

  const start = () => {
    setMessage(null)
    setCapturing(true)
    recognizer.startExample()
  }

  const stop = async () => {
    setCapturing(false)
    const result = recognizer.stopExample()
    if (!sign) return
    if (!result || result.frames.length < MIN_FRAMES) {
      setMessage('Muito curto. Toque em Gravar, faça o sinal inteiro e depois toque em Parar.')
      return
    }
    const hands = result.frames.filter((f) => f.leftHand || f.rightHand).length
    if (hands < 3) {
      setMessage('As mãos quase não apareceram. Grave de novo com as mãos na imagem.')
      return
    }
    setBusy(true)
    try {
      const example = {
        pessoa: code,
        sinal: sign,
        aspect: result.aspect,
        quando: new Date().toISOString(),
        quadros: compactFrames(result.frames),
      }
      await addExample(example)
      setExamples((list) => [...list, { pessoa: code, sinal: sign, quando: example.quando }])
      setMessage(`Guardado: ${sign}.`)
    } catch {
      setMessage('Não consegui guardar o exemplo neste aparelho. Pode faltar espaço.')
    } finally {
      setBusy(false)
    }
  }

  const redo = async () => {
    if (!last) return
    setBusy(true)
    try {
      await removeExample(last)
      setExamples((list) => list.filter((e) => e !== last))
      setMessage(`Apagado: ${last.sinal}. Grave de novo.`)
    } catch {
      setMessage('Não consegui apagar a última gravação.')
    } finally {
      setBusy(false)
    }
  }

  const changePerson = () => {
    setStarted(false)
    setPerson('')
    setConsent(false) // a autorização é de cada pessoa
    setSkipped([])
    setMessage(null)
  }

  const send = async () => {
    setBusy(true)
    try {
      await exportExamples(examples)
    } catch {
      setMessage('O envio não foi concluído. Os exemplos continuam guardados.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <details
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
      className="rounded-2xl border-2 border-line/40 bg-paper p-4"
    >
      <summary className="cursor-pointer text-title font-bold break-words hyphens-auto">
        Gravar exemplos para o treino
      </summary>
      <div className="mt-3 flex flex-col gap-4">
        {started ? (
          <>
            <ToggleGroup
              label="O que gravar"
              value={mode}
              onChange={(next) => {
                if (!capturing) setMode(next)
              }}
              options={[
                { value: 'guided', label: 'Sinais principais' },
                { value: 'free', label: 'Escolher sinal' },
              ]}
            />

            {mode === 'free' ? (
              <div className="flex flex-col gap-1">
                <label htmlFor={ids.sign} className="font-bold">
                  Sinal ou letra
                </label>
                <select
                  id={ids.sign}
                  value={chosen}
                  disabled={capturing}
                  onChange={(e) => setChosen(e.target.value)}
                  className="min-h-12 rounded-xl border-2 border-line bg-paper px-3 text-xl"
                >
                  <optgroup label="Sinais">
                    {signs.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Alfabeto (Ç, H, J, K, X e Z são com movimento)">
                    {LETTERS.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <p>Gravados desta pessoa: {mine.filter((e) => e.sinal === chosen).length}</p>
              </div>
            ) : sign ? (
              <div>
                <p className="text-muted">
                  Sinal {step.index + 1} de {guided.length}
                </p>
                <h3 className="text-[2rem] leading-tight font-bold break-words">{sign}</h3>
                <p className="font-bold">
                  Repetição {step.done + 1} de {REPETITIONS}
                </p>
              </div>
            ) : (
              <p className="text-title font-bold">
                Fim da lista: {step.completed} de {guided.length} sinais completos. Obrigado! Agora
                toque em Enviar exemplos ou em Trocar pessoa.
              </p>
            )}

            {!cameraOn && <p className="font-bold">Ligue a câmera acima para gravar.</p>}

            {capturing ? (
              <Button variant="urgent" size="large" onClick={() => void stop()}>
                Parar e guardar
              </Button>
            ) : (
              sign && (
                <Button variant="primary" size="large" disabled={!cameraOn || busy} onClick={start}>
                  Gravar
                </Button>
              )
            )}

            <p role="status" className="font-bold">
              {capturing ? '● Gravando… faça o sinal inteiro.' : message}
            </p>

            {!capturing && (
              <div className="grid grid-cols-2 gap-2">
                {last && (
                  <Button variant="neutral" disabled={busy} onClick={() => void redo()}>
                    Refazer a última
                  </Button>
                )}
                {mode === 'guided' && sign && (
                  <Button
                    variant="neutral"
                    disabled={busy}
                    onClick={() => {
                      setSkipped((list) => [...list, sign])
                      setMessage(null)
                    }}
                  >
                    Pular este sinal
                  </Button>
                )}
                <Button variant="neutral" disabled={busy} onClick={changePerson}>
                  Trocar pessoa
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <p>
              Grave pessoas que sabem Libras. O app mostra {guided.length} sinais importantes para o
              atendimento, um por um, e cada pessoa faz cada sinal {REPETITIONS} vezes. Pode parar
              quando quiser e continuar depois com o mesmo código.
            </p>
            <p className="text-muted">
              Grava só os pontos do corpo e das mãos, nunca a imagem. Fica neste aparelho até você
              tocar em Enviar exemplos.
            </p>
            <div className="flex flex-col gap-1">
              <label htmlFor={ids.person} className="font-bold">
                Código da pessoa (sem nome)
              </label>
              <input
                id={ids.person}
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                placeholder="Ex.: P1"
                autoComplete="off"
                maxLength={12}
                className="min-h-12 rounded-xl border-2 border-line bg-paper px-3 text-xl"
              />
            </div>
            <label htmlFor={ids.consent} className="flex items-start gap-3">
              <input
                id={ids.consent}
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-1 size-6 shrink-0"
              />
              <span>
                A pessoa que vai sinalizar autorizou gravar os pontos dela para treinar o app.
              </span>
            </label>
            <Button
              variant="primary"
              size="large"
              disabled={!consent || !/^[A-Z0-9-]{1,12}$/.test(code)}
              onClick={() => setStarted(true)}
            >
              Começar
            </Button>
            <p role="status" className="font-bold">
              {message}
            </p>
          </>
        )}

        <p className="flex items-center gap-2">
          <CheckIcon className="text-confirm" />
          Exemplos guardados neste aparelho: {examples.length}
        </p>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="neutral"
            disabled={examples.length === 0 || capturing || busy}
            onClick={() => void send()}
          >
            Enviar exemplos
          </Button>
          <Button
            variant="neutral"
            disabled={examples.length === 0 || capturing || busy}
            onClick={() => setConfirmClear(true)}
          >
            Apagar exemplos
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Apagar os exemplos?"
        confirmLabel="Sim, apagar"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          clearExamples().then(
            () => {
              setExamples([])
              setMessage('Exemplos apagados deste aparelho.')
            },
            () => setMessage('Não consegui apagar os exemplos. Tente de novo.'),
          )
        }}
      >
        <p>
          Apaga todos os exemplos guardados neste aparelho. Os que você já enviou continuam no lugar
          para onde enviou.
        </p>
      </ConfirmDialog>
    </details>
  )
}
