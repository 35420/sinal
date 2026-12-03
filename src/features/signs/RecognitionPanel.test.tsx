import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RecognitionPanel } from './RecognitionPanel'
import type { useRecognizer } from './useRecognizer'

type Recognizer = ReturnType<typeof useRecognizer>

const meta = {
  model: 'transformer',
  labels: ['Vacina', 'Medo', 'Nenhum sinal'],
  noneLabel: 'Nenhum sinal',
  threshold: 0.55,
  frames: 40,
  features: 100,
  preprocessVersion: 1,
  accuracyUnseenPeople: 0.9,
  trainedAt: '2026-12-01',
  dataset: 'teste',
}

function fake(overrides: Partial<Recognizer>): Recognizer {
  return {
    beginFile: vi.fn(),
    finishFile: vi.fn(),
    resetInput: vi.fn(),
    modelState: 'ready',
    meta,
    mode: 'manual',
    recording: false,
    decision: null,
    lastMs: null,
    words: [],
    candidates: [],
    confirmed: null,
    spelling: { meta: null },
    confirmPending: vi.fn(),
    rejectPending: vi.fn(),
    removeLast: vi.fn(),
    clearWords: vi.fn(),
    changeMode: vi.fn(),
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
    onFrame: vi.fn(),
    ...overrides,
  } as Recognizer
}

describe('RecognitionPanel', () => {
  it('pergunta se o sinal está certo antes de ele entrar na frase', async () => {
    const user = userEvent.setup()
    const recognizer = fake({
      decision: { kind: 'sign', label: 'Vacina', confidence: 0.9 },
      candidates: [
        { label: 'Vacina', confidence: 0.9 },
        { label: 'Medo', confidence: 0.05 },
      ],
    })
    render(<RecognitionPanel recognizer={recognizer} />)

    expect(screen.getByText('Parece ser:')).toBeInTheDocument()
    expect(screen.getByText('Está certo?')).toBeInTheDocument()
    expect(screen.getByTestId('sign-words')).toHaveTextContent('Nenhum sinal ainda.')

    await user.click(screen.getByRole('button', { name: 'Sim, é Vacina' }))
    expect(recognizer.confirmPending).toHaveBeenLastCalledWith('Vacina')
    // Segunda sugestão: a pessoa escolhe a certa.
    await user.click(screen.getByRole('button', { name: 'Medo' }))
    expect(recognizer.confirmPending).toHaveBeenLastCalledWith('Medo')
    await user.click(screen.getByRole('button', { name: 'Nenhum destes' }))
    expect(recognizer.rejectPending).toHaveBeenCalledOnce()
  })

  it('diz separado o acerto dos sinais antigos e o dos sinais de saúde', () => {
    const accuracyByGroup = {
      known: { signs: 20, top1: 0.95 },
      health: { signs: 167, top1: 0.23, top3: 0.38 },
    }
    render(
      <RecognitionPanel
        recognizer={fake({ meta: { ...meta, accuracyUnseenPeople: null, accuracyByGroup } })}
      />,
    )
    expect(
      screen.getByText(/95% em 20 sinais\. Nos outros 167 \(saúde\), só 23% .* 38% entre as três/),
    ).toBeInTheDocument()
  })

  it('anuncia o resultado numa área de status (leitor de tela)', () => {
    render(<RecognitionPanel recognizer={fake({ decision: { kind: 'none', confidence: 0.6 } })} />)
    const status = screen
      .getAllByRole('status')
      .find((element) => element.textContent?.includes('Não reconheci'))
    expect(status).toBeDefined()
    expect(screen.queryByText('Medo')).not.toBeInTheDocument()
  })

  it('depois da escolha, mostra o sinal que a PESSOA escolheu, não o do app', () => {
    render(
      <RecognitionPanel
        recognizer={fake({
          decision: { kind: 'sign', label: 'Vacina', confidence: 0.9 },
          confirmed: 'Medo',
          words: ['Medo'],
        })}
      />,
    )
    expect(screen.getByTestId('sign-confirmed')).toHaveTextContent('Medo')
    expect(screen.queryByText('Vacina')).not.toBeInTheDocument()
  })

  it('com certeza baixa, oferece as sugestões em vez de afirmar', () => {
    render(
      <RecognitionPanel
        recognizer={fake({
          decision: { kind: 'unsure', best: 'Medo', confidence: 0.3 },
          candidates: [
            { label: 'Medo', confidence: 0.3 },
            { label: 'Vacina', confidence: 0.2 },
          ],
        })}
      />,
    )
    expect(screen.getByTestId('sign-result')).toHaveTextContent(
      'Não tenho certeza. Foi algum destes?',
    )
    expect(screen.getByText(/Se não foi, faça o sinal de novo/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Medo' })).toBeInTheDocument()
  })
})
