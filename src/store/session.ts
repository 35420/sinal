import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { isExpired } from '../lib/expiry'
import { idbStorage } from '../lib/storage'
import type { Answer, Exchange } from '../lib/types'

type SessionData = {
  /** Histórico de perguntas e respostas deste atendimento. */
  exchanges: Exchange[]
  createdAt: number | null
}

type SessionState = SessionData & {
  addExchange: (questionId: string, answer: Answer) => void
  reset: () => void
}

const empty = (): SessionData => ({ exchanges: [], createdAt: null })

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      ...empty(),
      addExchange: (questionId, answer) =>
        set((s) => {
          const now = Date.now()
          return {
            exchanges: [...s.exchanges, { questionId, answer, at: now }],
            createdAt: s.createdAt ?? now,
          }
        }),
      reset: () => set(empty()),
    }),
    {
      name: 'sinalsaude-session',
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: ({ exchanges, createdAt }) => ({ exchanges, createdAt }),
      // Ao abrir o app, descarta o histórico guardado há 12 horas ou mais.
      merge: (persisted, current) => {
        const saved = persisted as Partial<SessionData> | undefined
        if (!saved) return current
        if (isExpired(saved.createdAt ?? null)) {
          // Vencido: além de não carregar, apaga do aparelho (antes ficava guardado
          // até a próxima resposta).
          queueMicrotask(() => void useSession.persist.clearStorage())
          return current
        }
        return { ...current, ...saved }
      },
    },
  ),
)
