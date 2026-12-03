import { useEffect } from 'react'
import { isExpired } from '../lib/expiry'
import { useComplaint } from './complaint'
import { useSession } from './session'

/**
 * Regra das 12 horas também com o app ABERTO (antes só valia ao abrir o app).
 * Num tablet de hospital que fica ligado, a queixa e as respostas de um paciente
 * não podem continuar à vista do próximo. `reset()` grava o estado vazio, então o
 * dado antigo sai também do armazenamento do aparelho.
 */
export function expireOldData(now = Date.now()) {
  if (isExpired(useComplaint.getState().createdAt, now)) useComplaint.getState().reset()
  if (isExpired(useSession.getState().createdAt, now)) useSession.getState().reset()
}

/** Confere a cada minuto e sempre que a pessoa volta para o app. */
export function useExpiryWatch() {
  useEffect(() => {
    expireOldData()
    const timer = window.setInterval(() => expireOldData(), 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') expireOldData()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
}
