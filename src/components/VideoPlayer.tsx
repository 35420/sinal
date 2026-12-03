import { useEffect, useRef, useState } from 'react'
import type { MediaItem } from '../content/schema'
import { cacheVideo, posterFor } from '../lib/videoCache'
import { Pictogram } from './Pictogram'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

function Placeholder({ item, text }: { item: MediaItem; text: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-line bg-paper p-4">
      <Pictogram src={item.pictogram ?? undefined} size={80} />
      <p className="font-bold text-muted">{text}</p>
    </div>
  )
}

const controlClass =
  'min-h-12 flex-1 rounded-xl border-2 border-line bg-paper px-3 font-bold text-ink aria-pressed:bg-ink aria-pressed:text-paper'

/**
 * Player do vídeo em Libras: sem som, dentro da página (playsInline),
 * repetindo sozinho, com Pausar, Ver de novo e velocidade 0,5x.
 * - Vídeo ainda não gravado: aviso "em produção" com pictograma.
 * - Quem pediu menos movimento no aparelho: não começa sozinho.
 * - Vídeo tocou bem: é guardado no aparelho para funcionar sem internet.
 */
export function VideoPlayer({ item }: { item: MediaItem }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [slow, setSlow] = useState(false)
  const [failed, setFailed] = useState(false)
  const autoPlay = !prefersReducedMotion()

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = slow ? 0.5 : 1
  }, [slow])

  if (item.video.status === 'pending') {
    return <Placeholder item={item} text="Vídeo em Libras em produção." />
  }
  if (failed) {
    return (
      <Placeholder
        item={item}
        text="Não foi possível abrir o vídeo sem internet. Em Sobre, toque em Baixar vídeos."
      />
    )
  }

  const toggle = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) void video.play().catch(() => setPlaying(false))
    else video.pause()
  }

  const restart = () => {
    const video = videoRef.current
    if (!video) return
    video.currentTime = 0
    void video.play().catch(() => setPlaying(false))
  }

  return (
    <figure className="flex flex-col gap-2">
      <video
        ref={videoRef}
        src={item.video.src}
        poster={posterFor(item.video.src)}
        muted
        playsInline
        loop
        autoPlay={autoPlay}
        preload="auto"
        aria-label={`Vídeo em Libras: ${item.labelPt}`}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedData={() => void cacheVideo(item.video.src)}
        onError={() => setFailed(true)}
        className="aspect-video w-full rounded-2xl bg-ink object-contain"
      />
      <figcaption className="sr-only">Vídeo sem som, em Libras.</figcaption>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={controlClass} onClick={toggle}>
          {playing ? 'Pausar' : 'Tocar'}
        </button>
        <button type="button" className={controlClass} onClick={restart}>
          Ver de novo
        </button>
        <button
          type="button"
          className={controlClass}
          aria-pressed={slow}
          onClick={() => setSlow((s) => !s)}
        >
          Devagar 0,5x
        </button>
      </div>
    </figure>
  )
}
