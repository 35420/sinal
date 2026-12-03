/** Estados da câmera e tradução dos erros do navegador. Sem câmera: dá para testar. */

export type CameraState =
  | 'idle'
  | 'starting'
  | 'loading_model'
  | 'running'
  | 'denied'
  | 'no_camera'
  | 'unsupported'
  | 'error'

/** Nome, mensagem e onde aconteceu: ajuda a diagnosticar em aparelhos reais. */
export const describeError = (error: unknown) =>
  error instanceof Error
    ? `${error.name}: ${error.message}
${error.stack ?? ''}`.trim()
    : String(error)

export function cameraErrorState(error: unknown): CameraState {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError')
    return 'no_camera'
  if (name === 'NotSupportedError') return 'unsupported'
  return 'error'
}
