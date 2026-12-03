import { useSyncExternalStore } from 'react'
import { useSettings } from './settings'

const subscribe = (onChange: () => void) => useSettings.persist.onFinishHydration(onChange)
const getSnapshot = () => useSettings.persist.hasHydrated()

/**
 * As preferências vêm do IndexedDB, que responde depois do primeiro desenho
 * da tela. Este hook diz quando já dá para confiar nelas (ex.: decidir se
 * mostra as boas-vindas). Sem IndexedDB, fica false e nada é decidido.
 */
export function useSettingsHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
