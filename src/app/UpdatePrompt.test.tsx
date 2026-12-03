import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UpdatePrompt } from './UpdatePrompt'

const mocks = vi.hoisted(() => ({
  native: false,
  register: vi.fn(() => ({
    needRefresh: [true, vi.fn()],
    updateServiceWorker: vi.fn(),
  })),
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => mocks.native } }))
vi.mock('virtual:pwa-register/react', () => ({ useRegisterSW: mocks.register }))

describe('UpdatePrompt', () => {
  beforeEach(() => mocks.register.mockClear())

  it('no navegador avisa que há versão nova', () => {
    mocks.native = false
    render(<UpdatePrompt />)
    expect(screen.getByRole('button', { name: 'Atualizar' })).toBeInTheDocument()
  })

  it('no APK não registra o service worker (senão abriria a versão antiga)', () => {
    mocks.native = true
    const { container } = render(<UpdatePrompt />)
    expect(mocks.register).not.toHaveBeenCalled()
    expect(container).toBeEmptyDOMElement()
  })
})
