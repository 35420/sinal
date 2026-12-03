import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('mostra os 4 botões principais na ordem certa, com URGENTE primeiro', () => {
    renderWithRouter(<HomePage />)
    const nav = screen.getByRole('navigation', { name: 'Ações principais' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'URGENTE',
      'Explicar o que sinto',
      'Responder perguntas',
      'Meu cartão',
    ])
    expect(links[0]).toHaveAttribute('href', '/urgente')
  })

  it('mostra o menu secundário', () => {
    renderWithRouter(<HomePage />)
    const nav = screen.getByRole('navigation', { name: 'Mais opções' })
    expect(within(nav).getByRole('link', { name: 'Escrever ou desenhar' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Ouvir o profissional' })).toHaveAttribute(
      'href',
      '/ouvir',
    )
    expect(within(nav).getByRole('link', { name: 'Meus direitos' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Sobre' })).toBeInTheDocument()
  })

  it('mostra o aviso de que não substitui intérprete nem diagnostica', () => {
    renderWithRouter(<HomePage />)
    expect(screen.getByRole('note')).toHaveTextContent(/não substitui intérprete/i)
    expect(screen.getByRole('note')).toHaveTextContent(/não faz diagnóstico/i)
  })
})
