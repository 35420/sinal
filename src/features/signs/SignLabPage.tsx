import { useEffect, useId, useState } from 'react'
import { paths } from '../../app/routes'
import { Button } from '../../components/Button'
import { AlertIcon, CheckIcon, InfoIcon } from '../../components/icons'
import { Notice } from '../../components/Notice'
import { PageLayout } from '../../components/PageLayout'
import { qualityMessages } from './quality'
import { ExampleRecorder } from './ExampleRecorder'
import { RecognitionPanel } from './RecognitionPanel'
import { useRecognizer } from './useRecognizer'
import { useSignCamera, type CameraState } from './useSignCamera'

export const SIGNS_TITLE = 'Reconhecer sinais (experimental)'

const stateMessages: Partial<Record<CameraState, string>> = {
  starting: 'Ligando a câmera… Se o celular perguntar, toque em Permitir.',
  loading_model: 'Preparando… Na primeira vez pode demorar (cerca de 28 MB).',
  denied:
    'A câmera foi bloqueada. Para usar, libere a câmera para este site nas configurações do navegador e toque em Ligar câmera de novo.',
  no_camera:
    'Não encontramos uma câmera livre neste aparelho. Feche outros apps que usam a câmera.',
  unsupported: 'Este navegador não permite usar a câmera. Tente o Chrome ou o Safari atualizados.',
  error:
    'Não foi possível preparar o reconhecimento. Confira a internet na primeira vez e tente de novo.',
}

/** Botões em cima da imagem da câmera: fundo sólido, para ler sobre qualquer cena. */
const cameraButton =
  'min-h-12 shrink-0 rounded-xl border-2 border-line bg-paper px-4 font-bold active:brightness-90'

const delegateNames = { GPU: 'placa de vídeo', CPU: 'processador' } as const

const msText = (ms: number | null) => (ms === null ? 'não funcionou' : `${ms} ms`)

const problemStates: CameraState[] = ['denied', 'no_camera', 'unsupported', 'error']

/**
 * Reconhecimento de Libras (experimental): câmera, pontos do corpo e das mãos,
 * avisos de enquadramento e, quando há modelo treinado, reconhecimento de 20
 * sinais isolados da base MINDS-Libras.
 */
export function SignLabPage() {
  const recognizer = useRecognizer()
  const {
    videoRef,
    canvasRef,
    state,
    source,
    stats,
    errorDetail,
    facing,
    canFlip,
    aspect,
    start,
    startFile,
    stop,
    flip,
    measure,
    measuring,
    measured,
  } = useSignCamera(recognizer.onFrame, recognizer.finishFile)
  const fileInputId = useId()
  const [recorderOpen, setRecorderOpen] = useState(false)
  const { resetInput } = recognizer
  // Fora de "vídeo analisando" ou "câmera ligada", ninguém manda quadros: limpa o
  // que estava sendo recebido (vídeo interrompido, câmera desligada ou trocada).
  const receiving = state === 'running' || state === 'loading_model' || state === 'starting'
  const fileInProgress = source === 'file' && receiving
  useEffect(() => {
    if (!fileInProgress && (!receiving || source === 'camera')) resetInput()
  }, [fileInProgress, receiving, source, resetInput])
  const active = state === 'starting' || state === 'loading_model' || state === 'running'
  const message = stateMessages[state]
  // Só a câmera da frente é espelhada (como um espelho). A de trás e os vídeos
  // aparecem como são.
  const mirror = source === 'camera' && facing === 'user' ? '-scale-x-100' : ''

  const issue = stats.issues[0]
  const spelled = recognizer.mode === 'letters' ? recognizer.spelling.letters.join('') : ''

  return (
    <PageLayout title={SIGNS_TITLE} backTo={paths.home} hideTitle={active}>
      {!active && (
        <>
          <Notice>
            {recognizer.modelState === 'ready'
              ? `Recurso experimental. Reconhece só ${(recognizer.meta?.labels.length ?? 1) - 1} sinais isolados e pode errar. Não traduz conversa. Não substitui intérprete.${recognizer.meta?.experimental ? ' VERSÃO DE TESTE: nos sinais de saúde ele ainda erra a maioria das vezes. Confira sempre.' : ''}`
              : 'Recurso experimental. Por enquanto ele só mostra os pontos do corpo e das mãos: ainda não reconhece sinais. Não substitui intérprete.'}
          </Notice>
          <p className="text-muted">
            A imagem da câmera fica só neste celular. Nada é gravado nem enviado.
          </p>
        </>
      )}

      {/* Ligada, a câmera é a tela: de ponta a ponta, sem cortar a imagem, com o que
          importa (enquadramento, gravação, letras) em cima dela. */}
      <div
        className={[
          'relative overflow-hidden bg-ink',
          active ? '-mx-4 -mt-5 max-h-[58dvh] sm:mx-0 sm:rounded-2xl' : 'rounded-2xl',
        ].join(' ')}
        style={{ aspectRatio: active ? aspect : 4 }}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Imagem da câmera"
          className={`absolute inset-0 h-full w-full object-contain ${mirror}`}
        />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${mirror}`}
        />
        {!active && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center font-bold text-paper">
            Câmera desligada
          </p>
        )}
        {recognizer.recording ? (
          // O painel embaixo já avisa o leitor de tela.
          <p
            aria-hidden="true"
            className="absolute inset-x-0 top-0 bg-urgent px-4 py-2 text-center text-title font-bold text-paper"
          >
            Gravando
          </p>
        ) : (
          state === 'running' &&
          source === 'camera' && (
            <p
              role="status"
              className={[
                'absolute inset-x-0 top-0 flex items-center gap-2 px-4 py-2 font-bold',
                issue ? 'bg-attention text-ink' : 'bg-ink/80 text-paper',
              ].join(' ')}
            >
              {issue ? (
                <AlertIcon className="shrink-0 text-[1.5rem]" />
              ) : (
                <CheckIcon className="shrink-0 text-[1.5rem]" />
              )}
              {issue ? qualityMessages[issue] : 'Corpo e mãos aparecendo'}
            </p>
          )
        )}
        {active && (
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2">
            {canFlip && source === 'camera' ? (
              <button
                type="button"
                onClick={flip}
                data-testid="flip-camera"
                aria-label={
                  facing === 'user' ? 'Virar: usar câmera de trás' : 'Virar: usar câmera da frente'
                }
                className={cameraButton}
              >
                Virar
              </button>
            ) : (
              <span />
            )}
            {spelled && (
              <p
                aria-hidden="true"
                className="min-w-0 rounded-xl bg-ink/85 px-3 py-1 text-title font-bold tracking-widest break-words text-paper"
              >
                {spelled}
              </p>
            )}
            <button
              type="button"
              onClick={stop}
              aria-label="Desligar câmera"
              className={cameraButton}
            >
              Desligar
            </button>
          </div>
        )}
      </div>

      {!active && (
        <Button variant="primary" size="large" onClick={() => void start()}>
          Ligar câmera
        </Button>
      )}

      {message && (
        <div
          role={problemStates.includes(state) ? 'alert' : 'status'}
          className={[
            'flex gap-3 rounded-2xl border-2 p-4',
            problemStates.includes(state)
              ? 'border-urgent bg-paper font-bold'
              : 'border-line/40 bg-paper',
          ].join(' ')}
        >
          {problemStates.includes(state) ? (
            <AlertIcon className="mt-0.5 shrink-0 text-[1.5rem] text-urgent" />
          ) : (
            <InfoIcon className="mt-0.5 shrink-0 text-[1.5rem]" />
          )}
          <div>
            <p>{message}</p>
            {errorDetail && problemStates.includes(state) && (
              <details className="mt-2 font-normal">
                <summary className="cursor-pointer">Detalhes técnicos</summary>
                <code className="mt-1 block text-base break-words">{errorDetail}</code>
              </details>
            )}
          </div>
        </div>
      )}

      {/* Gravando exemplos, o reconhecimento sai da frente: o botão fica logo abaixo da câmera. */}
      {(state === 'running' || source === 'file') && !recorderOpen && (
        <RecognitionPanel recognizer={recognizer} />
      )}

      {/* Só no APK de teste: gravar exemplos de mais pessoas para o treino. */}
      {recognizer.meta?.experimental && (
        <ExampleRecorder
          recognizer={recognizer}
          cameraOn={state === 'running' && source === 'camera' && !measuring}
          open={recorderOpen}
          onToggle={(open) => {
            if (open && recognizer.mode !== 'manual') recognizer.changeMode('manual')
            setRecorderOpen(open)
          }}
        />
      )}

      <details className="border-t border-line/40 pt-4" open={recognizer.meta?.experimental}>
        <summary className="cursor-pointer font-bold">Velocidade e teste com vídeo</summary>
        {state === 'running' && (
          <>
            <p className="mt-3" data-testid="camera-speed">
              Velocidade: {stats.fps} quadros por segundo · {stats.inferenceMs} ms por quadro
              {stats.delegate ? ` · ${delegateNames[stats.delegate]}` : ''}
              {stats.background ? ' · em segundo plano' : ''}
              {stats.camera
                ? ` · câmera ${stats.camera.width}×${stats.camera.height} a ${stats.camera.fps}`
                : ''}
            </p>
            {source === 'camera' && (
              <>
                <p className="mt-3 text-muted">
                  Se estiver lento, o app testa dois jeitos de analisar a imagem e fica com o mais
                  rápido. Leva alguns segundos. Fique na frente da câmera com as mãos aparecendo.
                </p>
                <Button
                  variant="neutral"
                  className="mt-2"
                  disabled={measuring}
                  onClick={() => void measure()}
                >
                  Achar o jeito mais rápido
                </Button>
              </>
            )}
            <p role="status" className="mt-2 font-bold" data-testid="camera-measured">
              {measuring
                ? 'Medindo… fique na frente da câmera.'
                : measured
                  ? `Medido: placa de vídeo ${msText(measured.GPU)} · processador ${msText(measured.CPU)}. Em uso: ${stats.delegate ? delegateNames[stats.delegate] : '…'}.`
                  : ''}
            </p>
          </>
        )}
        <p className="mt-3 text-muted">
          Escolha um vídeo curto de um sinal. Ele é lido só neste aparelho; nada é enviado.
        </p>
        <label htmlFor={fileInputId} className="mt-2 block font-bold">
          Escolher vídeo
        </label>
        <input
          id={fileInputId}
          type="file"
          accept="video/*"
          className="min-h-12 max-w-full"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            recognizer.beginFile()
            void startFile(file)
          }}
        />
      </details>
    </PageLayout>
  )
}

export default SignLabPage
