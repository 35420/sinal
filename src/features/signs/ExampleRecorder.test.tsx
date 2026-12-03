import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Example, ExampleRef } from './examples'
import type { FramePoints } from './quality'
import type { useRecognizer } from './useRecognizer'

const { stored } = vi.hoisted(() => ({ stored: [] as ExampleRef[] }))
vi.mock('./examples', () => ({
  loadExamples: async () => [...stored],
  addExample: async (e: Example) => void stored.push(e),
  removeExample: async (e: ExampleRef) =>
    void stored.splice(
      stored.findIndex((s) => s.quando === e.quando),
      1,
    ),
  clearExamples: async () => void stored.splice(0),
  compactFrames: () => [],
  exportExamples: vi.fn(),
}))

const { ExampleRecorder } = await import('./ExampleRecorder')

const hand = [{ x: 0.5, y: 0.5, z: 0, visibility: 1 }]
const frames = (hands: boolean): FramePoints[] =>
  Array.from({ length: 20 }, () => ({ pose: null, leftHand: null, rightHand: hands ? hand : null }))

function setup({ hands = true, cameraOn = true } = {}) {
  let n = 0
  const recognizer = {
    meta: { labels: ['Dor', 'Ajudar', 'Vacina', 'Nenhum sinal'], noneLabel: 'Nenhum sinal' },
    startExample: vi.fn(),
    stopExample: () => ({ frames: frames(hands), aspect: 0.75 }),
  } as unknown as ReturnType<typeof useRecognizer>
  vi.spyOn(Date.prototype, 'toISOString').mockImplementation(() => `2026-12-03T10:00:${10 + n++}Z`)
  render(
    <ExampleRecorder recognizer={recognizer} cameraOn={cameraOn} open onToggle={() => undefined} />,
  )
  return { user: userEvent.setup() }
}

async function begin(user: ReturnType<typeof userEvent.setup>, code = 'p1') {
  await user.type(screen.getByLabelText('Código da pessoa (sem nome)'), code)
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: 'Começar' }))
}

async function record(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Gravar' }))
  await user.click(screen.getByRole('button', { name: 'Parar e guardar' }))
}

describe('ExampleRecorder', () => {
  beforeEach(() => {
    stored.splice(0)
    vi.restoreAllMocks()
  })

  it('só começa com código e autorização', async () => {
    const { user } = setup()
    expect(screen.getByRole('button', { name: 'Começar' })).toBeDisabled()
    await user.type(screen.getByLabelText('Código da pessoa (sem nome)'), 'P1')
    expect(screen.getByRole('button', { name: 'Começar' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: 'Começar' })).toBeEnabled()
  })

  it('guia sinal por sinal, com 5 repetições de cada', async () => {
    const { user } = setup()
    await begin(user)
    // Só entram os sinais que o modelo conhece: 2 dos 30 neste teste.
    expect(screen.getByText('Sinal 1 de 2')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Dor' })).toBeVisible()
    for (let i = 1; i <= 5; i++) {
      expect(screen.getByText(`Repetição ${i} de 5`)).toBeVisible()
      await record(user)
    }
    expect(screen.getByRole('heading', { name: 'Ajudar' })).toBeVisible()
    expect(stored).toHaveLength(5)
    expect(stored[0]).toMatchObject({ pessoa: 'P1', sinal: 'Dor' })
  })

  it('refazer apaga a última repetição', async () => {
    const { user } = setup()
    await begin(user)
    expect(screen.queryByRole('button', { name: 'Refazer a última' })).toBeNull()
    await record(user)
    await user.click(screen.getByRole('button', { name: 'Refazer a última' }))
    expect(stored).toHaveLength(0)
    expect(screen.getByText('Repetição 1 de 5')).toBeVisible()
  })

  it('pular passa para o próximo; no fim, avisa', async () => {
    const { user } = setup()
    await begin(user)
    await user.click(screen.getByRole('button', { name: 'Pular este sinal' }))
    expect(screen.getByRole('heading', { name: 'Ajudar' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Pular este sinal' }))
    expect(screen.getByText(/Fim da lista/)).toBeVisible()
  })

  it('sem mãos na imagem, não guarda e explica', async () => {
    const { user } = setup({ hands: false })
    await begin(user)
    await record(user)
    expect(stored).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent('As mãos quase não apareceram')
  })

  it('trocar de pessoa pede a autorização de novo', async () => {
    const { user } = setup()
    await begin(user)
    await user.click(screen.getByRole('button', { name: 'Trocar pessoa' }))
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(screen.getByLabelText('Código da pessoa (sem nome)')).toHaveValue('')
  })

  it('também grava um sinal escolhido', async () => {
    const { user } = setup()
    await begin(user)
    await user.click(screen.getByRole('button', { name: 'Escolher sinal' }))
    await user.selectOptions(screen.getByLabelText('Sinal ou letra'), 'Vacina')
    await record(user)
    expect(stored[0]).toMatchObject({ sinal: 'Vacina' })
  })
})
