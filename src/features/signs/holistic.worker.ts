import './onlySameOrigin' // primeiro: trava os pedidos para fora do app
import { create, toFramePoints, warmUp } from './holistic'
import type { WorkerReply, WorkerRequest } from './liveHolistic'

/** MediaPipe em segundo plano: a tela não trava enquanto um quadro é analisado. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage(message: WorkerReply): void
}
let holistic: Awaited<ReturnType<typeof create>> | null = null

const fail = (error: unknown) =>
  scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : `${error}` })

scope.onmessage = ({ data }) => {
  if (data.type === 'load') {
    create(data.delegate).then((created) => {
      holistic = warmUp(created)
      scope.postMessage({ type: 'ready' })
    }, fail)
    return
  }
  try {
    const started = performance.now()
    holistic!.landmarker.detectForVideo(data.image, data.now, (result) => {
      scope.postMessage({
        type: 'points',
        points: toFramePoints(result),
        ms: performance.now() - started,
      })
    })
  } catch (error) {
    fail(error)
  } finally {
    data.image.close()
  }
}
