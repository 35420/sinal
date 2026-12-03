import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { useEffect } from 'react'

/**
 * Tela de fundo escuro (URGENTE): hora, bateria e notificações do celular em branco.
 * Nas outras telas são escuras (capacitor.config.ts), porque o cabeçalho é branco.
 */
export function useLightStatusBarIcons(): void {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const set = (style: SystemBarsStyle) => {
      SystemBars.setStyle({ style }).catch(() => undefined) // só aparência
    }
    set(SystemBarsStyle.Dark)
    return () => set(SystemBarsStyle.Light)
  }, [])
}
