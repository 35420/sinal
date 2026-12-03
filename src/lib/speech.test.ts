import { beforeEach, describe, expect, it, vi } from 'vitest'
import { localPortugueseVoice, NoVoiceError, speak } from './speech'

const mocks = vi.hoisted(() => ({ native: false, speak: vi.fn(), stop: vi.fn() }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => mocks.native },
  registerPlugin: () => ({ speak: mocks.speak, stop: mocks.stop }),
}))

const voice = (lang: string, localService: boolean) =>
  ({ lang, localService, name: `${lang}-${localService}` }) as SpeechSynthesisVoice

function browser(voices: SpeechSynthesisVoice[]) {
  const spoken: { text: string; voice: SpeechSynthesisVoice | null }[] = []
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      text: string
      constructor(text: string) {
        this.text = text
      }
    },
  )
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => voices,
    cancel: vi.fn(),
    addEventListener: (_: string, callback: () => void) => callback(),
    speak: (u: { text: string; voice: SpeechSynthesisVoice; onend: () => void }) => {
      spoken.push({ text: u.text, voice: u.voice })
      u.onend()
    },
  })
  return spoken
}

describe('falar a frase', () => {
  beforeEach(() => {
    mocks.native = false
    mocks.speak.mockReset()
    vi.unstubAllGlobals()
  })

  it('prefere a voz do Brasil instalada no aparelho', () => {
    const br = voice('pt-BR', true)
    expect(localPortugueseVoice([voice('en-US', true), voice('pt-PT', true), br])).toBe(br)
  })

  it('nunca usa voz que passa pela internet: a frase é dado de saúde', async () => {
    const spoken = browser([voice('pt-BR', false), voice('en-US', true)])
    await expect(speak('Dor.')).rejects.toBeInstanceOf(NoVoiceError)
    expect(spoken).toEqual([])
  })

  it('fala com a voz local', async () => {
    const br = voice('pt-BR', true)
    const spoken = browser([voice('pt-BR', false), br])
    await speak('Dor de cabeça.')
    expect(spoken).toEqual([{ text: 'Dor de cabeça.', voice: br }])
  })

  it('navegador sem fala: avisa que não há voz', async () => {
    await expect(speak('Dor.')).rejects.toBeInstanceOf(NoVoiceError)
  })

  it('no APK usa a voz do Android e traduz a falta de voz', async () => {
    mocks.native = true
    mocks.speak.mockResolvedValueOnce(undefined)
    await speak('Febre.')
    expect(mocks.speak).toHaveBeenCalledWith({ text: 'Febre.' })
    mocks.speak.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'NO_VOICE' }))
    await expect(speak('Febre.')).rejects.toBeInstanceOf(NoVoiceError)
  })
})
