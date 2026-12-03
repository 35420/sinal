import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { isExpired } from '../lib/expiry'
import { idbStorage } from '../lib/storage'
import { emptyComplaint, type Complaint } from '../lib/types'

type ComplaintState = Complaint & {
  toggleRegion: (id: string) => void
  toggleSymptom: (id: string) => void
  setIntensity: (value: number) => void
  setSince: (id: string) => void
  setTookMedicine: (text: string) => void
  reset: () => void
}

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id]

/** Marca o início da queixa na primeira resposta, para a regra das 12 horas. */
const touch = (state: Complaint) => state.createdAt ?? Date.now()

export const useComplaint = create<ComplaintState>()(
  persist(
    (set) => ({
      ...emptyComplaint(),
      toggleRegion: (id) =>
        set((s) => ({ regionIds: toggle(s.regionIds, id), createdAt: touch(s) })),
      toggleSymptom: (id) =>
        set((s) => ({ symptomIds: toggle(s.symptomIds, id), createdAt: touch(s) })),
      setIntensity: (value) => set((s) => ({ intensity: value, createdAt: touch(s) })),
      setSince: (id) => set((s) => ({ since: id, createdAt: touch(s) })),
      setTookMedicine: (text) => set((s) => ({ tookMedicine: text, createdAt: touch(s) })),
      reset: () => set(emptyComplaint()),
    }),
    {
      name: 'sinalsaude-complaint',
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: ({ regionIds, symptomIds, intensity, since, tookMedicine, createdAt }) => ({
        regionIds,
        symptomIds,
        intensity,
        since,
        tookMedicine,
        createdAt,
      }),
      // Ao abrir o app, descarta a queixa guardada há 12 horas ou mais.
      merge: (persisted, current) => {
        const saved = persisted as Partial<Complaint> | undefined
        if (!saved) return current
        if (isExpired(saved.createdAt ?? null)) {
          // Vencido: além de não carregar, apaga do aparelho (antes ficava guardado
          // até a próxima resposta).
          queueMicrotask(() => void useComplaint.persist.clearStorage())
          return current
        }
        return { ...current, ...saved }
      },
    },
  ),
)
