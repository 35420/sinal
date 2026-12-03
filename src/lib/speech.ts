import { Capacitor, registerPlugin } from '@capacitor/core'

/*
 * Fala um texto em português SÓ com voz do próprio aparelho: a frase pode ser dado de
 * saúde e não sai dele. No APK, OfflineSpeechPlugin.java (o WebView do Android não tem
 * speechSynthesis); no navegador, só vozes com `localService`.
 */

type OfflineSpeech = { speak: (o: { text: string }) => Promise<void>; stop: () => Promise<void> }

const native = registerPlugin<OfflineSpeech>('OfflineSpeech')

/** O aparelho não tem voz em português instalada. */
export class NoVoiceError extends Error {}

const synthesis = () => (typeof speechSynthesis === 'undefined' ? null : speechSynthesis)

export function localPortugueseVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const usable = voices.filter((v) => v.localService && /^pt\b/i.test(v.lang))
  return usable.find((v) => /^pt[-_]BR/i.test(v.lang)) ?? usable[0] ?? null
}

/** Alguns navegadores só entregam a lista de vozes um pouco depois. */
async function browserVoices(speech: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const now = speech.getVoices()
  if (now.length > 0) return now
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 1500)
    speech.addEventListener(
      'voiceschanged',
      () => {
        clearTimeout(timer)
        resolve()
      },
      { once: true },
    )
  })
  return speech.getVoices()
}

/** Fala o texto; termina quando acabar de falar. Sem voz em português: NoVoiceError. */
export async function speak(text: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await native.speak({ text })
    } catch (error) {
      if ((error as { code?: string }).code === 'NO_VOICE') throw new NoVoiceError()
      throw error
    }
    return
  }
  const speech = synthesis()
  const voice = speech && localPortugueseVoice(await browserVoices(speech))
  if (!speech || !voice) throw new NoVoiceError()
  speech.cancel()
  await new Promise<void>((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = 0.95
    utterance.onend = () => resolve()
    utterance.onerror = (event) =>
      event.error === 'canceled' || event.error === 'interrupted'
        ? resolve()
        : reject(new Error(event.error))
    speech.speak(utterance)
  })
}

export async function stopSpeaking(): Promise<void> {
  if (Capacitor.isNativePlatform()) await native.stop().catch(() => undefined)
  else synthesis()?.cancel()
}
