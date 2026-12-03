import { beforeEach, describe, expect, it, vi } from 'vitest'

// O IndexedDB não existe no jsdom; os testes usam um armazenamento em memória.
vi.mock('idb-keyval', () => {
  const store = new Map<string, unknown>()
  return {
    get: async (key: string) => store.get(key),
    set: async (key: string, value: unknown) => void store.set(key, value),
    del: async (key: string) => void store.delete(key),
  }
})

const { useBoard } = await import('./board')
const { useComplaint } = await import('./complaint')
const { useSession } = await import('./session')
const { endSession } = await import('./endSession')

describe('endSession', () => {
  beforeEach(() => endSession())

  it('apaga queixa, histórico e quadro', () => {
    useComplaint.getState().toggleRegion('chest')
    useComplaint.getState().setIntensity(7)
    useSession.getState().addExchange('q_diabetes', 'no')
    useBoard.getState().setText('dor forte')

    endSession()

    expect(useComplaint.getState().regionIds).toEqual([])
    expect(useComplaint.getState().intensity).toBeNull()
    expect(useComplaint.getState().createdAt).toBeNull()
    expect(useSession.getState().exchanges).toEqual([])
    expect(useBoard.getState().text).toBe('')
  })

  it('o histórico guarda pergunta, resposta e hora', () => {
    useSession.getState().addExchange('q_diabetes', 'yes')
    const [exchange] = useSession.getState().exchanges
    expect(exchange).toMatchObject({ questionId: 'q_diabetes', answer: 'yes' })
    expect(typeof exchange?.at).toBe('number')
    expect(useSession.getState().createdAt).toBe(exchange?.at)
  })
})
