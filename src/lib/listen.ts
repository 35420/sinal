import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

/*
 * Transforma a fala em texto SÓ dentro do aparelho (OfflineListenPlugin.java, Android 12
 * ou mais novo). A conversa é dado de saúde: no navegador não há reconhecimento de voz,
 * porque ele costuma mandar o áudio para um servidor. Aí a pessoa escreve.
 */

/**
 * ready: pode ouvir · unknown: só dá para saber tentando (Android 12) ·
 * download: falta baixar o português · downloading: o Android está baixando ·
 * unavailable: este aparelho não ouve sem internet.
 */
export type ListenStatus = 'ready' | 'unknown' | 'download' | 'downloading' | 'unavailable'

export type ListenErrorCode =
  'DENIED' | 'NO_SPEECH' | 'NO_LANGUAGE' | 'UNAVAILABLE' | 'CANCELED' | 'FAILED'

type OfflineListen = {
  check: () => Promise<{ status: ListenStatus }>
  download: () => Promise<void>
  listen: () => Promise<{ text: string }>
  stop: () => Promise<void>
  cancel: () => Promise<void>
  addListener: (
    event: 'partial',
    callback: (data: { text: string }) => void,
  ) => Promise<PluginListenerHandle>
}

const native = registerPlugin<OfflineListen>('OfflineListen')

/** Alguns aparelhos podem não responder se têm o idioma: aí só dá para saber tentando. */
const CHECK_TIMEOUT_MS = 4000

export async function listenStatus(): Promise<ListenStatus> {
  if (!Capacitor.isNativePlatform()) return 'unavailable'
  const noAnswer = new Promise<{ status: ListenStatus }>((resolve) => {
    setTimeout(() => resolve({ status: 'unknown' }), CHECK_TIMEOUT_MS)
  })
  try {
    return (await Promise.race([native.check(), noAnswer])).status
  } catch {
    return 'unavailable'
  }
}

/** Pede ao Android para baixar o português. O download é do próprio Android. */
export const downloadPortuguese = () => native.download()

/** Ouve uma frase. `onPartial` recebe o que já foi entendido, enquanto a pessoa fala. */
export async function listen(onPartial: (text: string) => void): Promise<string> {
  const handle = await native.addListener('partial', ({ text }) => onPartial(text))
  try {
    return (await native.listen()).text
  } finally {
    void handle.remove()
  }
}

export function listenErrorCode(error: unknown): ListenErrorCode {
  return (error as { code?: ListenErrorCode } | null)?.code ?? 'FAILED'
}

/** Terminou de falar: o que foi ouvido vira texto. */
export const stopListening = () => native.stop().catch(() => undefined)

/** Desliga o microfone e descarta o que foi ouvido. */
export async function cancelListening(): Promise<void> {
  if (Capacitor.isNativePlatform()) await native.cancel().catch(() => undefined)
}
