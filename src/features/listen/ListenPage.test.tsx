import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithRouter } from '../../test/renderWithRouter'
import { ListenPage } from './ListenPage'

const mocks = vi.hoisted(() => ({
  native: true,
  plugin: {
    check: vi.fn(),
    download: vi.fn(),
    listen: vi.fn(),
    stop: vi.fn(),
    cancel: vi.fn(),
    addListener: vi.fn(),
  },
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => mocks.native },
  registerPlugin: () => mocks.plugin,
}))

const field = () => screen.getByLabelText('Frase')
const listenButton = () => screen.findByRole('button', { name: 'Ouvir' })

describe('ListenPage', () => {
  beforeEach(() => {
    mocks.native = true
    for (const method of Object.values(mocks.plugin))
      method.mockReset().mockResolvedValue(undefined)
    mocks.plugin.check.mockResolvedValue({ status: 'ready' })
    mocks.plugin.addListener.mockResolvedValue({ remove: vi.fn() })
  })

  it('o que o app ouviu vai para conferência, não direto para o paciente', async () => {
    mocks.plugin.listen.mockResolvedValue({ text: 'onde dói' })
    renderWithRouter(<ListenPage />)
    await userEvent.click(await listenButton())
    await waitFor(() => expect(field()).toHaveValue('Onde dói'))
    expect(screen.queryByTestId('shown-phrase')).not.toBeInTheDocument()
    expect(screen.getByText(/Confira antes de mostrar/)).toBeInTheDocument()
  })

  it('mostra a frase e cada palavra com as mãos', async () => {
    renderWithRouter(<ListenPage />)
    await userEvent.type(field(), 'Tem febre?')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar ao paciente' }))
    expect(screen.getByTestId('shown-phrase')).toHaveTextContent('Tem febre?')
    const words = within(screen.getByRole('list', { name: 'Palavra por palavra' }))
    expect(words.getAllByRole('heading').map((h) => h.textContent)).toEqual(['TEM', 'FEBRE'])
    const images = [...document.querySelectorAll('img[src^="/alphabet/"]')]
    expect(images.map((img) => img.getAttribute('src'))).toEqual(
      [...'TEMFEBRE'].map((letter) => `/alphabet/${letter}.webp`),
    )
  })

  it('"Corrigir" volta com o texto, "Nova frase" apaga', async () => {
    renderWithRouter(<ListenPage />)
    await userEvent.type(field(), 'Dor')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar ao paciente' }))
    await userEvent.click(screen.getByRole('button', { name: 'Corrigir' }))
    expect(field()).toHaveValue('Dor')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar ao paciente' }))
    await userEvent.click(screen.getByRole('button', { name: 'Nova frase' }))
    expect(field()).toHaveValue('')
  })

  it('sem permissão do microfone, explica e deixa escrever', async () => {
    mocks.plugin.listen.mockRejectedValue(Object.assign(new Error('x'), { code: 'DENIED' }))
    renderWithRouter(<ListenPage />)
    await userEvent.click(await listenButton())
    expect(await screen.findByRole('alert')).toHaveTextContent(/microfone/i)
    expect(field()).toBeEnabled()
  })

  it('aparelho sem voz offline: não mostra "Ouvir" e deixa escrever', async () => {
    mocks.plugin.check.mockResolvedValue({ status: 'unavailable' })
    renderWithRouter(<ListenPage />)
    expect(await screen.findByText(/não consegue ouvir sem internet/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ouvir' })).not.toBeInTheDocument()
    expect(field()).toBeEnabled()
  })

  it('o Android não respondeu se tem português: mostra "Ouvir" e tenta', async () => {
    mocks.plugin.check.mockReturnValue(new Promise(() => undefined))
    renderWithRouter(<ListenPage />)
    expect(screen.queryByRole('button', { name: 'Ouvir' })).not.toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: 'Ouvir' }, { timeout: 6000 }),
    ).toBeInTheDocument()
  }, 10_000)

  it('falta baixar o português: só baixa quando a pessoa pede', async () => {
    mocks.plugin.check.mockResolvedValue({ status: 'download' })
    renderWithRouter(<ListenPage />)
    const button = await screen.findByRole('button', { name: 'Baixar o português' })
    expect(mocks.plugin.download).not.toHaveBeenCalled()
    await userEvent.click(button)
    expect(mocks.plugin.download).toHaveBeenCalledOnce()
  })

  it('no navegador nunca usa o microfone: a voz iria para a internet', async () => {
    mocks.native = false
    renderWithRouter(<ListenPage />)
    expect(await screen.findByText(/não consegue ouvir sem internet/)).toBeInTheDocument()
    expect(mocks.plugin.check).not.toHaveBeenCalled()
    expect(mocks.plugin.listen).not.toHaveBeenCalled()
  })

  it('sair da tela desliga o microfone', async () => {
    mocks.plugin.listen.mockReturnValue(new Promise(() => undefined))
    const { unmount } = renderWithRouter(<ListenPage />)
    await userEvent.click(await listenButton())
    expect(await screen.findByRole('button', { name: 'Parar' })).toBeInTheDocument()
    unmount()
    expect(mocks.plugin.cancel).toHaveBeenCalled()
  })
})
