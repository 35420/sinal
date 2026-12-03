/** Falhas seguidas até desistir. */
export const MAX_FAILURES = 5

/**
 * Chama `process` uma vez para cada quadro NOVO do vídeo, o mais cedo possível.
 *
 * Antes o laço usava só `requestAnimationFrame`: terminada a análise, esperava a
 * próxima vez que a tela redesenha, mesmo já havendo um quadro novo da câmera.
 * Agora, se já chegou um quadro novo durante a análise, começa o próximo em seguida
 * (com uma pausa mínima, para a tela e os botões responderem). Sem quadro novo,
 * espera o aviso da tela, sem gastar bateria à toa.
 *
 * Se `process` devolve uma promessa (análise em segundo plano), espera terminar: nunca
 * há dois quadros na fila, e o próximo é sempre o mais novo.
 *
 * Um quadro ruim não para a câmera. Mas MAX_FAILURES falhas seguidas (por exemplo, o
 * Android tirou a placa de vídeo do app) param o laço e chamam `onStuck`.
 *
 * Devolve a função que para o laço.
 */
export function watchFrames(
  video: HTMLVideoElement,
  process: () => void | Promise<void>,
  onStuck: (error: unknown) => void = () => undefined,
): () => void {
  let lastTime = -1
  let stopped = false
  let failures = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let raf: number | null = null

  const hasNewFrame = () => video.readyState >= 2 && video.currentTime !== lastTime
  // (`process` pode ter desligado a câmera.)
  const next = () => {
    if (!stopped) timer = setTimeout(tick, 0)
  }
  const done = () => {
    failures = 0
    next()
  }
  const failed = (error: unknown) => {
    // Ao desligar, o quadro que estava sendo analisado é abandonado: não é falha.
    if (stopped) return
    failures++
    if (failures < MAX_FAILURES) return next()
    stopped = true
    onStuck(error)
  }

  const tick = () => {
    timer = null
    raf = null
    if (stopped) return
    if (!hasNewFrame()) {
      raf = requestAnimationFrame(tick)
      return
    }
    lastTime = video.currentTime
    try {
      const work = process()
      if (work) work.then(done, failed)
      else done()
    } catch (error) {
      failed(error)
    }
  }
  timer = setTimeout(tick, 0)

  return () => {
    stopped = true
    if (timer !== null) clearTimeout(timer)
    if (raf !== null) cancelAnimationFrame(raf)
  }
}
