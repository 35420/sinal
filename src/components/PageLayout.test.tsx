import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import { PageLayout } from './PageLayout'

describe('PageLayout', () => {
  it('move o foco para o título ao abrir a tela', () => {
    renderWithRouter(<PageLayout title="Onde dói?">conteúdo</PageLayout>)
    expect(screen.getByRole('heading', { level: 1, name: 'Onde dói?' })).toHaveFocus()
  })

  it('mostra Voltar e o passo quando informados', () => {
    renderWithRouter(
      <PageLayout title="Onde dói?" backTo="/" step={{ current: 1, total: 4 }}>
        conteúdo
      </PageLayout>,
    )
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/')
    expect(screen.getByText('Passo 1 de 4')).toBeInTheDocument()
  })

  it('não mostra Voltar na tela inicial', () => {
    renderWithRouter(<PageLayout title="Início">conteúdo</PageLayout>)
    expect(screen.queryByRole('link', { name: 'Voltar' })).not.toBeInTheDocument()
  })
})
