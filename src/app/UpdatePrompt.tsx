import { Capacitor } from '@capacitor/core'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '../components/Button'

/**
 * No APK o app inteiro já está instalado: sem service worker, senão ele continuaria
 * abrindo a versão antiga depois de atualizar (ver MainActivity.java).
 */
export function UpdatePrompt() {
  return Capacitor.isNativePlatform() ? null : <WebUpdatePrompt />
}

/**
 * Faixa fixa que aparece quando há uma versão nova do app.
 * Não recarrega sozinha: a pessoa decide (pode estar no meio do atendimento).
 */
function WebUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <section
      aria-label="Atualização disponível"
      className="border-b-2 border-ink bg-attention px-4 pt-[calc(0.75rem+var(--safe-top))] pb-3 text-ink"
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-center">
        <p className="font-bold sm:flex-1">Nova versão do app disponível.</p>
        <div className="flex gap-3">
          <Button variant="primary" onClick={() => void updateServiceWorker(true)}>
            Atualizar
          </Button>
          <Button variant="neutral" onClick={() => setNeedRefresh(false)}>
            Depois
          </Button>
        </div>
      </div>
    </section>
  )
}
