import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SpellingPanel } from './SpellingPanel'
import type { useSpelling } from './useSpelling'

type Spelling = ReturnType<typeof useSpelling>

const fake = (overrides: Partial<Spelling>) =>
  ({
    meta: { movingLetters: ['H', 'J', 'K', 'X', 'Z'] },
    suggestsMotion: true,
    letters: [],
    reading: null,
    choose: vi.fn(),
    add: vi.fn(),
    ...overrides,
  }) as unknown as Spelling

describe('SpellingPanel: letra com movimento', () => {
  it('sugere a letra do movimento, mas ela só entra se a pessoa tocar', async () => {
    const spelling = fake({
      letters: ['I'],
      reading: { kind: 'letter', letter: 'I', options: ['J', 'Y'], motion: 'J' },
    })
    render(<SpellingPanel spelling={spelling} onWord={vi.fn()} />)
    expect(screen.getByTestId('spelled-word')).toHaveTextContent('I')
    expect(screen.getByRole('status')).toHaveTextContent('O movimento parece o da letra J')
    expect(spelling.choose).not.toHaveBeenCalled()
    const options = within(screen.getByRole('group', { name: 'Trocar a última letra' }))
    await userEvent.click(options.getByRole('button', { name: 'J' }))
    expect(spelling.choose).toHaveBeenCalledWith('J')
  })

  it('sem sugestão, pergunta qual foi', () => {
    const reading = { kind: 'moving' as const, options: ['H', 'J'] }
    render(<SpellingPanel spelling={fake({ reading })} onWord={vi.fn()} />)
    expect(screen.getByRole('status')).toHaveTextContent('Parece uma letra com movimento')
    expect(screen.getByRole('status')).not.toHaveTextContent('O movimento parece')
  })
})
