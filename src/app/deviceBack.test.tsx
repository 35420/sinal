import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDeviceBack, goBack } from './deviceBack'
import { HomePage } from './HomePage'
import { AboutPage } from '../features/about/AboutPage'
import { UrgentPage } from '../features/emergency/UrgentPage'
import { ConfirmDialog } from '../components/ConfirmDialog'

const native = vi.hoisted(() => ({
  isNative: true,
  onBack: null as null | (() => void),
  minimizeApp: vi.fn(() => Promise.resolve()),
  remove: vi.fn(() => Promise.resolve()),
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => native.isNative },
  SystemBars: { setStyle: () => Promise.resolve() },
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT' },
}))
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: (_event: string, callback: () => void) => {
      native.onBack = callback
      return Promise.resolve({ remove: native.remove })
    },
    minimizeApp: native.minimizeApp,
  },
}))

function Shell({ children }: { children: React.ReactNode }) {
  useDeviceBack()
  return children
}

function open(path: string) {
  const page = (element: React.ReactNode) => <Shell>{element}</Shell>
  const router = createMemoryRouter(
    [
      { path: '/', element: page(<HomePage />) },
      { path: '/sobre', element: page(<AboutPage />) },
      { path: '/urgente', element: page(<UrgentPage />) },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const pressBack = () => act(() => native.onBack?.())

beforeEach(() => {
  native.isNative = true
  native.onBack = null
  native.minimizeApp.mockClear()
})

describe('botão voltar do celular', () => {
  it('numa tela interna volta para o início, sem sair do app', () => {
    const router = open('/sobre')
    pressBack()
    expect(router.state.location.pathname).toBe('/')
    expect(native.minimizeApp).not.toHaveBeenCalled()
  })

  it('no início, o app vai para o fundo', () => {
    open('/')
    pressBack()
    expect(native.minimizeApp).toHaveBeenCalledOnce()
  })

  it('na URGÊNCIA volta primeiro à mensagem principal e só depois sai', async () => {
    const router = open('/urgente')
    await userEvent.click(screen.getByRole('button', { name: 'Pedir para alguém ligar 192' }))
    pressBack()
    expect(router.state.location.pathname).toBe('/urgente')
    expect(screen.getByRole('button', { name: 'Pedir para alguém ligar 192' })).toBeInTheDocument()
    pressBack()
    expect(router.state.location.pathname).toBe('/')
  })

  it('URGENTE aberta de outra tela volta para essa tela', async () => {
    const router = open('/sobre')
    await userEvent.click(screen.getByRole('link', { name: 'URGENTE' }))
    expect(router.state.location.pathname).toBe('/urgente')
    pressBack()
    expect(router.state.location.pathname).toBe('/sobre')
  })

  it('com uma confirmação aberta, só cancela a confirmação', () => {
    const onCancel = vi.fn()
    const leave = vi.fn()
    render(
      <>
        <button data-back onClick={leave}>
          Voltar
        </button>
        <ConfirmDialog
          open
          title="Apagar?"
          confirmLabel="Sim"
          onConfirm={vi.fn()}
          onCancel={onCancel}
        />
      </>,
    )
    expect(goBack()).toBe(true)
    expect(onCancel).toHaveBeenCalledOnce()
    expect(leave).not.toHaveBeenCalled()
  })

  it('no navegador não muda nada', () => {
    native.isNative = false
    open('/sobre')
    expect(native.onBack).toBeNull()
  })
})
