/*
 * Cache dos vídeos em Libras para usar sem internet.
 *
 * Por que guardar o arquivo inteiro: o <video> pede o arquivo em pedaços
 * (Range requests). Um pedaço (resposta 206) não pode ir para o cache, então
 * o service worker sozinho nunca guardaria o vídeo. Aqui baixamos o arquivo
 * completo (200) e o service worker responde aos pedaços a partir dele
 * (RangeRequestsPlugin do Workbox, configurado em vite.config.ts).
 */

/** Mesmo nome usado em vite.config.ts (runtimeCaching). */
export const VIDEO_CACHE = 'sinalsaude-videos'

/** Capa do vídeo: mesmo nome, com .jpg. */
export const posterFor = (src: string) => src.replace(/\.mp4$/, '.jpg')

const cachesAvailable = () => typeof caches !== 'undefined'

export async function isVideoCached(src: string): Promise<boolean> {
  if (!cachesAvailable()) return false
  const cache = await caches.open(VIDEO_CACHE)
  return (await cache.match(src)) !== undefined
}

/** Guarda um vídeo (e a capa) no cache. Silencioso se falhar: é só um reforço. */
export async function cacheVideo(src: string): Promise<boolean> {
  if (!cachesAvailable()) return false
  try {
    const cache = await caches.open(VIDEO_CACHE)
    if (!(await cache.match(src))) await cache.add(src)
    await cache.add(posterFor(src)).catch(() => undefined)
    return true
  } catch {
    return false
  }
}

export type DownloadProgress = { done: number; total: number; failed: string[] }

/**
 * Baixa todos os vídeos, um de cada vez, avisando o progresso.
 * Erros não param o processo: a lista `failed` diz o que faltou.
 */
export async function downloadAllVideos(
  sources: string[],
  onProgress: (progress: DownloadProgress) => void,
  signal?: AbortSignal,
): Promise<DownloadProgress> {
  const progress: DownloadProgress = { done: 0, total: sources.length, failed: [] }
  onProgress({ ...progress })
  if (cachesAvailable() && navigator.storage?.persist) {
    // Pede ao navegador para não apagar o cache quando faltar espaço.
    await navigator.storage.persist().catch(() => false)
  }
  for (const src of sources) {
    if (signal?.aborted) break
    const ok = await cacheVideo(src)
    if (!ok) progress.failed.push(src)
    progress.done++
    onProgress({ ...progress, failed: [...progress.failed] })
  }
  return progress
}

export async function countCachedVideos(sources: string[]): Promise<number> {
  const results = await Promise.all(sources.map(isVideoCached))
  return results.filter(Boolean).length
}
