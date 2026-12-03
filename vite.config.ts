/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import vercel from './vercel.json' with { type: 'json' }

/**
 * Os mesmos cabeçalhos de segurança da Vercel (CSP, Permissions-Policy…) no
 * `npm run preview`: assim os testes ponta a ponta rodam com a CSP de verdade.
 */
const securityHeaders = Object.fromEntries(
  (vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? []).map((h) => [h.key, h.value]),
)

/**
 * A mesma CSP também vai dentro do index.html do build (meta tag). Assim ela vale
 * onde não há cabeçalhos HTTP, como no APK Android (Capacitor) — e o envio de
 * estatísticas do MediaPipe ao Google continua bloqueado. `frame-ancestors` só
 * funciona como cabeçalho, então sai da versão em meta tag.
 */
const cspMeta = (securityHeaders['Content-Security-Policy'] ?? '')
  .split(';')
  .map((part) => part.trim())
  .filter((part) => part && !part.startsWith('frame-ancestors'))
  .join('; ')

/** Resumo do conteúdo dos modelos usados neste build (ver modelUrl em signModel.ts). */
function signModelVersion(): string {
  const dir = join('public', process.env['VITE_SIGN_MODEL_DIR'] ?? '/models/')
  const hash = createHash('sha256')
  const files = existsSync(dir) ? readdirSync(dir) : []
  for (const name of files.filter((file) => file.startsWith('libras_')).sort())
    hash.update(name).update(readFileSync(join(dir, name)))
  return hash.digest('hex').slice(0, 10)
}

export default defineConfig({
  define: { __SIGN_MODEL_VERSION__: JSON.stringify(signModelVersion()) },
  preview: { headers: securityHeaders },
  // No `npm run dev` a CSP completa quebraria o recarregamento automático (scripts
  // inline do Vite). Fica só o bloqueio de conexões externas: assim o registro de
  // uso que o MediaPipe tenta mandar ao Google também é bloqueado durante o desenvolvimento.
  server: { headers: { 'Content-Security-Policy': "connect-src 'self' ws: wss:" } },
  plugins: [
    {
      // O ONNX Runtime traz uma cópia do seu WASM (~15 MB) que o app nunca usa:
      // ele carrega o de /onnxruntime/ (wasmPaths em signModel.ts). Sai do build e do APK.
      name: 'drop-unused-ort-wasm',
      apply: 'build',
      generateBundle(_options, bundle) {
        for (const name of Object.keys(bundle)) {
          if (/^assets\/ort-wasm-simd-threaded.*\.wasm$/.test(name)) delete bundle[name]
        }
      },
    },
    {
      // O modelo de teste (public/models/teste/) só vai no build de teste
      // (npm run build:teste). No build normal ele é retirado do dist.
      name: 'drop-test-model',
      apply: 'build',
      closeBundle() {
        if (!process.env['VITE_SIGN_MODEL_DIR']) {
          rmSync(new URL('./dist/models/teste', import.meta.url), { recursive: true, force: true })
        }
      },
    },
    {
      name: 'csp-meta',
      apply: 'build',
      transformIndexHtml: (html) =>
        html.replace(
          '<head>',
          `<head>
    <meta http-equiv="Content-Security-Policy" content="${cspMeta}" />`,
        ),
    },
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'logo.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: '/',
        name: 'SinalSaúde',
        short_name: 'SinalSaúde',
        description:
          'Ajuda a pessoa surda a explicar o que sente ao profissional de saúde, mesmo sem internet.',
        lang: 'pt-BR',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#0B4F8A',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App, fontes e pictogramas em precache. Vídeos (mp4) ficam de fora:
        // entram em cache sob demanda na fase 5.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff2,webmanifest}'],
        // MediaPipe (≈15 MB) e modelo (≈14 MB) não entram na instalação do app:
        // só são guardados quando a pessoa abre o reconhecimento de sinais.
        globIgnores: ['mediapipe/**', 'models/**', 'onnxruntime/**'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Vídeos em Libras: guardados sob demanda (ao tocar) ou todos de uma vez
        // (Sobre > Baixar vídeos), e servidos em pedaços para o <video> (Safari exige).
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/mediapipe/') ||
              url.pathname.startsWith('/models/') ||
              url.pathname.startsWith('/onnxruntime/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'sinalsaude-mediapipe',
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/videos/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'sinalsaude-videos', // igual a VIDEO_CACHE em src/lib/videoCache.ts
              rangeRequests: true,
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // Máquinas lentas (e o CI) passavam do limite padrão de 5 s.
    testTimeout: 15_000,
  },
})
