import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SESSION_TTL_MS } from '../lib/expiry'

// O IndexedDB não existe no jsdom; os testes usam um armazenamento em memória.
vi.mock('idb-keyval', () => {
  const store = new Map<string, unknown>()
  return {
    get: async (key: string) => store.get(key),
    set: async (key: string, value: unknown) => void store.set(key, value),
    del: async (key: string) => void store.delete(key),
  }
})

const { useComplaint } = await import('./complaint')
const { useSession } = await import('./session')
const { expireOldData } = await import('./expiryWatch')

describe('expireOldData (12 horas com o app aberto)', () => {
  const start = 1_000_000

  beforeEach(() => {
    useComplaint.getState().reset()
    useSession.getState().reset()
    useComplaint.setState({ symptomIds: ['fever'], createdAt: start })
    useSession.setState({
      exchanges: [{ questionId: 'pain', answer: 'yes', at: start }],
      createdAt: start,
    })
  })

  it('antes de 12 horas: mantém a queixa e as respostas', () => {
    expireOldData(start + SESSION_TTL_MS - 1)
    expect(useComplaint.getState().symptomIds).toEqual(['fever'])
    expect(useSession.getState().exchanges).toHaveLength(1)
  })

  it('com 12 horas: apaga a queixa e as respostas', () => {
    expireOldData(start + SESSION_TTL_MS)
    expect(useComplaint.getState().symptomIds).toEqual([])
    expect(useComplaint.getState().createdAt).toBeNull()
    expect(useSession.getState().exchanges).toEqual([])
  })
})
