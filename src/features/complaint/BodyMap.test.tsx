import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BodyMap } from './BodyMap'

/** O braço desenhado à esquerda da tela começa em x=66 (ver BodyMap). */
const isScreenLeft = (element: HTMLElement) =>
  element.querySelector('path')?.getAttribute('d')?.startsWith('M66') === true

describe('BodyMap', () => {
  it('de frente, o braço direito da pessoa fica à esquerda da tela', () => {
    render(<BodyMap view="front" selected={[]} onToggle={() => {}} />)
    expect(isScreenLeft(screen.getByRole('checkbox', { name: 'Braço direito' }))).toBe(true)
    expect(isScreenLeft(screen.getByRole('checkbox', { name: 'Braço esquerdo' }))).toBe(false)
  })

  it('de costas, o braço direito da pessoa fica à direita da tela', () => {
    render(<BodyMap view="back" selected={[]} onToggle={() => {}} />)
    expect(isScreenLeft(screen.getByRole('checkbox', { name: 'Braço direito' }))).toBe(false)
    expect(isScreenLeft(screen.getByRole('checkbox', { name: 'Braço esquerdo' }))).toBe(true)
  })

  it('cada braço e cada perna é escolhido sozinho', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    render(<BodyMap view="front" selected={['left_leg']} onToggle={onToggle} />)

    await user.click(screen.getByRole('checkbox', { name: 'Braço esquerdo' }))
    expect(onToggle).toHaveBeenCalledWith('left_arm')
    expect(screen.getByRole('checkbox', { name: 'Perna esquerda' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByRole('checkbox', { name: 'Perna direita' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
  })

  it('boca e garganta são escolhidas separadamente', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    render(<BodyMap view="front" selected={['mouth']} onToggle={onToggle} />)

    expect(screen.getByRole('checkbox', { name: 'Boca' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('checkbox', { name: 'Garganta' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    await user.click(screen.getByRole('checkbox', { name: 'Garganta' }))
    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(onToggle).toHaveBeenCalledWith('throat')
  })
})
