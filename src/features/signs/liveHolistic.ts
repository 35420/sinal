import HolisticWorker from './holistic.worker?worker'
import { create, toFramePoints, warmUp, type Delegate } from './holistic'
import type { FramePoints } from './quality'

/*
 * MediaPipe da câmera ao vivo. De preferência em segundo plano (Worker): cada quadro
 * leva dezenas de milissegundos, e antes a tela e os botões ficavam travados nesse tempo.
 * Onde não der (navegador antigo), roda na própria tela, como antes.
 */

export type WorkerRequest =
  { type: 'load'; delegate: Delegate } | { type: 'frame'; image: ImageBitmap; now: number }
export type WorkerReply =
  | { type: 'ready' }
  | { type: 'points'; points: FramePoints; ms: number }
  | { type: 'error'; message: string }

type Detected = { points: FramePoints; ms: number }
export type Mode = { delegate: Delegate; background: boolean }
export type LiveHolistic = Mode & {
  /** `now` tem de crescer a cada quadro. Em segundo plano a imagem é consumida. */
  detect(image: ImageBitmap | HTMLVideoElement, now: number): Promise<Detected>
  close(): void
}

/** Sem resposta neste tempo, desiste do segundo plano e tenta de outro jeito. */
const LOAD_LIMIT_MS = 45_000

export function workerHolistic(
  delegate: Delegate,
  createWorker: () => Worker = () => new HolisticWorker(),
): Promise<LiveHolistic> {
  return new Promise((resolve, reject) => {
    const worker = createWorker()
    let waiting: { resolve: (value: Detected) => void; reject: (error: Error) => void }[] = []
    let closed = false
    const close = () => {
      closed = true
      clearTimeout(limit)
      worker.terminate()
      const left = waiting
      waiting = []
      for (const frame of left) frame.reject(new Error('câmera desligada'))
    }
    const giveUp = (message: string) => {
      close()
      reject(new Error(message))
    }
    const limit = setTimeout(() => giveUp('o MediaPipe demorou demais'), LOAD_LIMIT_MS)
    let ready = false
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      if (data.type === 'points') waiting.shift()?.resolve(data)
      else if (data.type === 'error') {
        if (ready) waiting.shift()?.reject(new Error(data.message))
        else giveUp(data.message)
      } else {
        ready = true
        clearTimeout(limit)
        resolve({
          delegate,
          background: true,
          close,
          detect: (image, now) =>
            new Promise((done, failed) => {
              if (closed) return failed(new Error('segundo plano encerrado'))
              waiting.push({ resolve: done, reject: failed })
              const message: WorkerRequest = { type: 'frame', image: image as ImageBitmap, now }
              worker.postMessage(message, [image as ImageBitmap])
            }),
        })
      }
    }
    worker.onerror = (event) => giveUp(event.message || 'segundo plano indisponível')
    worker.postMessage({ type: 'load', delegate } satisfies WorkerRequest)
  })
}

async function directHolistic(delegate: Delegate): Promise<LiveHolistic> {
  const { landmarker } = warmUp(await create(delegate))
  return {
    delegate,
    background: false,
    close: () => landmarker.close(),
    detect: async (image, now) => {
      const started = performance.now()
      let points: FramePoints = { pose: null, leftHand: null, rightHand: null }
      landmarker.detectForVideo(image, now, (result) => {
        points = toFramePoints(result)
      })
      return { points, ms: performance.now() - started }
    },
  }
}

const load = ({ delegate, background }: Mode) =>
  background ? workerHolistic(delegate) : directHolistic(delegate)

/** Ordem das tentativas. `preferred`: o que a medição deste aparelho achou mais rápido. */
export function modesFor(preferred: Delegate | null): Mode[] {
  const order: Delegate[] = preferred === 'CPU' ? ['CPU', 'GPU'] : ['GPU', 'CPU']
  return order.flatMap((delegate) => [
    { delegate, background: true },
    { delegate, background: false },
  ])
}

export async function loadFirst(
  modes: Mode[],
  loadMode: (mode: Mode) => Promise<LiveHolistic> = load,
): Promise<LiveHolistic> {
  let last: unknown
  for (const mode of modes) {
    try {
      return await loadMode(mode)
    } catch (error) {
      last = error
    }
  }
  throw last
}

const DELEGATE_KEY = 'sinalsaude.signs.delegate'

function savedDelegate(): Delegate | null {
  try {
    return localStorage.getItem(DELEGATE_KEY) === 'CPU' ? 'CPU' : null
  } catch {
    return null
  }
}

let loading: Promise<LiveHolistic> | null = null

/** Carrega o MediaPipe da câmera uma vez só e reaproveita. */
export function loadLive(): Promise<LiveHolistic> {
  loading ??= loadFirst(modesFor(savedDelegate()))
  // Se nada funcionar, permite tentar de novo depois.
  loading.catch(() => {
    loading = null
  })
  return loading
}

/** Descarta o MediaPipe atual (parou de funcionar ou vai ser medido): o próximo é novo. */
export async function dropLive(): Promise<void> {
  const old = loading
  loading = null
  await old?.then(
    (live) => live.close(),
    () => undefined,
  )
}

export const grab = (live: LiveHolistic, video: HTMLVideoElement) =>
  live.background ? createImageBitmap(video) : Promise.resolve(video)

export const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? Infinity

/** Tempo por quadro de cada jeito (ms), ou null se o aparelho não deixou. */
export type Measured = Record<Delegate, number | null>

const WARM_FRAMES = 5
const TIMED_FRAMES = 15
/** Só troca para o processador se ele ganhar com folga: gasta mais bateria. */
const CPU_MARGIN = 0.85

/**
 * Mede placa de vídeo e processador com a própria câmera ligada e guarda o mais rápido
 * para as próximas vezes. A análise ao vivo tem de estar parada. Nada é enviado.
 * `stillOn`: se a pessoa desligou a câmera no meio, a medição não vale (devolve null).
 */
export async function measureModes(
  video: HTMLVideoElement,
  stillOn: () => boolean,
): Promise<Measured | null> {
  await dropLive()
  const result: Measured = { GPU: null, CPU: null }
  for (const delegate of ['GPU', 'CPU'] as const) {
    let live: LiveHolistic | null = null
    try {
      live = await loadFirst(modesFor(delegate).slice(0, 2))
      const times: number[] = []
      for (let i = 0; i < WARM_FRAMES + TIMED_FRAMES; i++) {
        const { ms } = await live.detect(await grab(live, video), performance.now())
        if (i >= WARM_FRAMES) times.push(ms)
      }
      result[delegate] = Math.round(median(times))
    } catch {
      // Este jeito não funciona aqui: fica null.
    } finally {
      live?.close()
    }
  }
  if (!stillOn()) return null
  try {
    if (result.CPU !== null && result.CPU < (result.GPU ?? Infinity) * CPU_MARGIN)
      localStorage.setItem(DELEGATE_KEY, 'CPU')
    else localStorage.removeItem(DELEGATE_KEY)
  } catch {
    // sem armazenamento: vale só a ordem normal
  }
  return result
}
