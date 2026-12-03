import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect } from 'react'

/**
 * O que o botão (ou gesto) de voltar do celular faz, do mais interno para o mais externo:
 * 1. janela de confirmação aberta: fecha, como em Cancelar;
 * 2. parte interna da tela (`data-back="inner"`, ex.: editar cartão): sai dela;
 * 3. tela interna (`data-back`): o mesmo que o botão Voltar do topo;
 * 4. tela inicial: devolve false (o app vai para o fundo, sem fechar).
 *
 * Usa os próprios botões da tela em vez do histórico: assim o Voltar do celular e o
 * da tela sempre levam ao mesmo lugar, sem ficar indo e vindo entre duas telas.
 */
export function goBack(root: ParentNode = document): boolean {
  const dialog = root.querySelector('dialog[open]')
  if (dialog) {
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    return true
  }
  const target =
    root.querySelector<HTMLElement>('[data-back="inner"]') ??
    root.querySelector<HTMLElement>('[data-back]')
  if (!target) return false
  target.click()
  return true
}

/** Liga o voltar do celular no app Android. No navegador, vale o voltar do navegador. */
export function useDeviceBack(): void {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listener = App.addListener('backButton', () => {
      if (!goBack()) void App.minimizeApp()
    })
    return () => {
      void listener.then((handle) => handle.remove())
    }
  }, [])
}
