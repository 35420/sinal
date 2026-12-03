import { describe, expect, it, vi } from 'vitest'
import { onlySameOrigin } from './onlySameOrigin'

describe('onlySameOrigin', () => {
  const guarded = () => {
    const fetch = vi.fn().mockResolvedValue('ok')
    const scope = {
      fetch: fetch as unknown as typeof globalThis.fetch,
      location: { origin: 'https://localhost', href: 'https://localhost/assets/worker.js' },
    }
    onlySameOrigin(scope)
    return { scope, fetch }
  }

  it('deixa ler os arquivos do próprio app', async () => {
    const { scope, fetch } = guarded()
    await scope.fetch('/models/holistic_landmarker.task')
    await scope.fetch(new URL('https://localhost/mediapipe/wasm/a.wasm'))
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('bloqueia as estatísticas do MediaPipe e qualquer outro endereço', async () => {
    const { scope, fetch } = guarded()
    await expect(scope.fetch('https://odml.pa.googleapis.com/v1/log')).rejects.toThrow('bloqueado')
    await expect(scope.fetch(new Request('http://exemplo.com/'))).rejects.toThrow('bloqueado')
    expect(fetch).not.toHaveBeenCalled()
  })
})
