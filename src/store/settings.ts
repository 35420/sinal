import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { idbStorage } from '../lib/storage'

type SettingsState = {
  /** A pessoa já viu (ou pulou) as telas de primeiro acesso. */
  onboardingDone: boolean
  setOnboardingDone: (done: boolean) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (setState) => ({
      onboardingDone: false,
      setOnboardingDone: (done) => setState({ onboardingDone: done }),
    }),
    {
      name: 'sinalsaude-settings',
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: (state) => ({ onboardingDone: state.onboardingDone }),
    },
  ),
)
