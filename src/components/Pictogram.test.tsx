import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Pictogram } from './Pictogram'

describe('Pictogram', () => {
  it('mostra o marcador local quando não há arquivo', () => {
    const { container } = render(<Pictogram />)
    expect(container.querySelector('[data-placeholder="pictogram"]')).not.toBeNull()
  })

  it('troca a imagem pelo marcador se o arquivo falhar', () => {
    const { container } = render(<Pictogram src="/pictograms/nao-existe.png" />)
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('alt', '')
    fireEvent.error(img!)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-placeholder="pictogram"]')).not.toBeNull()
  })
})
