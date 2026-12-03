import { beforeEach, describe, expect, it, vi } from 'vitest'

// O IndexedDB não existe no jsdom: cada "banco" vira um Map.
const { old, stored } = vi.hoisted(() => ({
  old: new Map<string, unknown>(),
  stored: new Map<string, unknown>(),
}))
vi.mock('idb-keyval', () => ({
  createStore: () => stored,
  get: async (key: string, store = old) => store.get(key),
  set: async (key: string, value: unknown, store = old) => void store.set(key, value),
  del: async (key: string, store = old) => void store.delete(key),
  keys: async (store = old) => [...store.keys()],
  clear: async (store = old) => store.clear(),
}))

const { addExample, clearExamples, exportParts, loadExamples, removeExample } =
  await import('./examples')

const example = (sinal: string, quando: string, pessoa = 'P1') => ({
  pessoa,
  sinal,
  quando,
  aspect: 0.75,
  quadros: [{ pose: null, leftHand: null, rightHand: [[0.1, 0.2, 0]] }],
})

describe('exemplos gravados', () => {
  beforeEach(() => {
    old.clear()
    stored.clear()
  })

  it('guarda um por um e lista em ordem, sem carregar os pontos', async () => {
    await addExample(example('Febre', '2026-12-03T10:00:02Z'))
    await addExample(example('Dor', '2026-12-03T10:00:01Z'))
    expect(stored.size).toBe(2)
    expect(await loadExamples()).toEqual([
      { pessoa: 'P1', sinal: 'Dor', quando: '2026-12-03T10:00:01Z' },
      { pessoa: 'P1', sinal: 'Febre', quando: '2026-12-03T10:00:02Z' },
    ])
  })

  it('refazer: apaga só aquele exemplo', async () => {
    await addExample(example('Dor', 'a'))
    await addExample(example('Dor', 'b'))
    await removeExample({ pessoa: 'P1', sinal: 'Dor', quando: 'b' })
    expect((await loadExamples()).map((e) => e.quando)).toEqual(['a'])
  })

  it('exemplos guardados por uma versão antiga do app não se perdem', async () => {
    old.set('sinalsaude-exemplos', [example('Dor', 'a')])
    expect(await loadExamples()).toHaveLength(1)
    expect(old.has('sinalsaude-exemplos')).toBe(false)
    expect(await loadExamples()).toHaveLength(1)
  })

  it('envia em partes que juntas formam o arquivo do treino', async () => {
    for (let i = 0; i < 45; i++)
      await addExample(example('Dor', `2026-${String(i).padStart(2, '0')}`))
    const parts: string[] = []
    for await (const part of exportParts(await loadExamples())) parts.push(part)
    expect(parts.length).toBeGreaterThan(2)
    const file = JSON.parse(parts.join(''))
    expect(file.versao).toBe(1)
    expect(file.exemplos).toHaveLength(45)
    expect(file.exemplos[0]).toEqual(example('Dor', '2026-00'))
  })

  it('apagar tira tudo', async () => {
    await addExample(example('Dor', 'a'))
    await clearExamples()
    expect(await loadExamples()).toEqual([])
  })
})
