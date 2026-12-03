import type { CapacitorConfig } from '@capacitor/cli'

/**
 * App Android de TESTE (APK) feito com o Capacitor: o mesmo app web (pasta dist)
 * dentro de um WebView. Endereço interno https://localhost (contexto seguro:
 * câmera e service worker funcionam). Ver docs/ANDROID.md.
 */
const config: CapacitorConfig = {
  appId: 'dev.sinalsaude.app',
  appName: 'SinalSaúde',
  webDir: 'dist',
  android: {
    // Nada de conteúdo misto (http dentro de https).
    allowMixedContent: false,
  },
  plugins: {
    // Tela inteira: o CSS deixa livre o espaço das barras (--safe-top, --safe-bottom).
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      // Hora e ícones escuros sobre o cabeçalho branco, mesmo com o celular no tema
      // escuro. A tela URGENTE (vermelha) troca para ícones brancos.
      style: 'LIGHT',
    },
  },
}

export default config
