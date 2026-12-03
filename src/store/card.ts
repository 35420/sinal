import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { healthCardSchema } from '../lib/card'
import { idbStorage } from '../lib/storage'
import type { HealthCard } from '../lib/types'

type CardState = {
  card: HealthCard | null
  save: (card: HealthCard) => void
  clear: () => void
}

/**
 * Cartão de saúde. Fica só neste aparelho e NÃO expira:
 * é apagado apenas quando a pessoa pede ("Apagar tudo").
 */
export const useCard = create<CardState>()(
  persist(
    (set) => ({
      card: null,
      save: (card) => set({ card }),
      clear: () => set({ card: null }),
    }),
    {
      name: 'sinalsaude-card',
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: ({ card }) => ({ card }),
      // Dado salvo que não passe na validação é descartado, nunca mostrado.
      merge: (persisted, current) => {
        const saved = (persisted as { card?: unknown } | undefined)?.card
        const parsed = healthCardSchema.safeParse(saved)
        return { ...current, card: parsed.success ? (parsed.data as HealthCard) : null }
      },
    },
  ),
)
