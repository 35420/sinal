import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { Notice } from '../../components/Notice'
import { recordedVideoSources } from '../../content'
import { countCachedVideos, downloadAllVideos, type DownloadProgress } from '../../lib/videoCache'

type Status = 'idle' | 'downloading' | 'done'

/**
 * "Baixar vídeos para usar sem internet": baixa um por um, mostra o
 * progresso e diz quantos falharam. Nada some sozinho da tela.
 */
export function VideoDownload({ sources = recordedVideoSources }: { sources?: string[] }) {
  const [cached, setCached] = useState<number | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [progress, setProgress] = useState<DownloadProgress | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    let active = true
    void countCachedVideos(sources).then((n) => active && setCached(n))
    return () => {
      active = false
      abortRef.current?.abort()
    }
  }, [sources])

  const total = sources.length

  if (total === 0) {
    return (
      <div className="flex flex-col gap-3">
        <Notice tone="info">
          Ainda não há vídeos em Libras gravados. Quando houver, você poderá baixá-los aqui para
          usar sem internet.
        </Notice>
        <Button variant="primary" disabled>
          Baixar vídeos para usar sem internet
        </Button>
      </div>
    )
  }

  const start = async () => {
    abortRef.current = new AbortController()
    setStatus('downloading')
    const result = await downloadAllVideos(sources, setProgress, abortRef.current.signal)
    setCached(await countCachedVideos(sources))
    setProgress(result)
    setStatus('done')
  }

  const failed = progress?.failed.length ?? 0

  return (
    <div className="flex flex-col gap-3">
      <p aria-live="polite">
        {cached === null
          ? 'Conferindo os vídeos deste celular…'
          : `${cached} de ${total} vídeos guardados neste celular.`}
      </p>

      {status === 'downloading' && progress && (
        <div className="flex flex-col gap-1">
          <label htmlFor="video-progress" className="font-bold">
            Baixando: {progress.done} de {progress.total}
          </label>
          <progress
            id="video-progress"
            max={progress.total}
            value={progress.done}
            className="h-4 w-full accent-primary"
          />
        </div>
      )}

      {status === 'done' && failed === 0 && (
        <p role="status" className="rounded-2xl bg-confirm p-4 font-bold text-paper">
          ✓ Pronto! Os vídeos estão neste celular.
        </p>
      )}
      {status === 'done' && failed > 0 && (
        <p role="alert" className="rounded-2xl border-2 border-urgent bg-paper p-4 font-bold">
          ⚠ {failed} {failed === 1 ? 'vídeo não baixou' : 'vídeos não baixaram'}. Confira a internet
          e tente de novo.
        </p>
      )}

      <Button variant="primary" disabled={status === 'downloading'} onClick={() => void start()}>
        {status === 'done' && failed > 0
          ? 'Tentar de novo'
          : 'Baixar vídeos para usar sem internet'}
      </Button>
    </div>
  )
}
