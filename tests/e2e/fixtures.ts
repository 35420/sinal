import { test as base } from '@playwright/test'

/**
 * Testes que não são sobre o primeiro acesso começam com as boas-vindas
 * já vistas. O script roda antes do app e grava a preferência no mesmo
 * lugar que o app usa (idb-keyval: banco "keyval-store", tabela "keyval").
 * A gravação é pedida antes da leitura do app, e o IndexedDB respeita a ordem.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      const request = indexedDB.open('keyval-store')
      request.onupgradeneeded = () => request.result.createObjectStore('keyval')
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('keyval', 'readwrite')
        tx.objectStore('keyval').put(
          JSON.stringify({ state: { onboardingDone: true }, version: 1 }),
          'sinalsaude-settings',
        )
        tx.oncomplete = () => db.close()
      }
    })
    await provide(page)
  },
})

export { expect, type Page } from '@playwright/test'
