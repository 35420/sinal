import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  countCachedVideos,
  downloadAllVideos,
  posterFor,
  type DownloadProgress,
} from './videoCache'

/** Cache falso em memória: "/videos/quebrado.mp4" sempre falha. */
function installFakeCaches() {
  const stored = new Set<string>()
  const cache = {
    match: async (url: string) => (stored.has(url) ? new Response('ok') : undefined),
    add: async (url: string) => {
      if (url.includes('quebrado')) throw new Error('rede')
      stored.add(url)
    },
  }
  vi.stubGlobal('caches', { open: async () => cache })
  return stored
}

describe('videoCache', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', { storage: { persist: async () => true } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('capa tem o mesmo nome do vídeo, com .jpg', () => {
    expect(posterFor('/videos/q_diabetes.mp4')).toBe('/videos/q_diabetes.jpg')
  })

  it('baixa um por um, avisa o progresso e lista as falhas', async () => {
    const stored = installFakeCaches()
    const steps: DownloadProgress[] = []
    const result = await downloadAllVideos(
      ['/videos/a.mp4', '/videos/quebrado.mp4', '/videos/b.mp4'],
      (p) => steps.push(p),
    )

    expect(steps.map((s) => s.done)).toEqual([0, 1, 2, 3])
    expect(result).toEqual({ done: 3, total: 3, failed: ['/videos/quebrado.mp4'] })
    expect(stored.has('/videos/a.mp4')).toBe(true)
    expect(stored.has('/videos/a.jpg')).toBe(true)
    expect(await countCachedVideos(['/videos/a.mp4', '/videos/quebrado.mp4'])).toBe(1)
  })

  it('para quando cancelado', async () => {
    installFakeCaches()
    const controller = new AbortController()
    controller.abort()
    const result = await downloadAllVideos(['/videos/a.mp4'], () => {}, controller.signal)
    expect(result.done).toBe(0)
  })
})
