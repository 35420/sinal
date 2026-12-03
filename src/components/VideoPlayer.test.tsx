import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { MediaItem } from '../content'
import { VideoPlayer } from './VideoPlayer'

const item = (status: MediaItem['video']['status']): MediaItem => ({
  id: 'q_diabetes',
  labelPt: 'Tem diabetes?',
  pictogram: null,
  video: { src: '/videos/q_diabetes.mp4', status },
  review: 'pending',
})

describe('VideoPlayer', () => {
  it('vídeo ainda não gravado: mostra o aviso, sem player', () => {
    const { container } = render(<VideoPlayer item={item('pending')} />)
    expect(screen.getByText('Vídeo em Libras em produção.')).toBeInTheDocument()
    expect(container.querySelector('video')).toBeNull()
  })

  it('vídeo gravado: sem som, na página, repetindo, com capa e controles', async () => {
    const user = userEvent.setup()
    const { container } = render(<VideoPlayer item={item('validated')} />)
    const video = container.querySelector('video')!
    expect(video.muted).toBe(true)
    expect(video).toHaveAttribute('playsinline')
    expect(video.loop).toBe(true)
    expect(video).toHaveAttribute('poster', '/videos/q_diabetes.jpg')

    const slow = screen.getByRole('button', { name: 'Devagar 0,5x' })
    await user.click(slow)
    expect(slow).toHaveAttribute('aria-pressed', 'true')
    expect(video.playbackRate).toBe(0.5)
    expect(screen.getByRole('button', { name: 'Ver de novo' })).toBeInTheDocument()
  })

  it('erro ao abrir o vídeo: explica como baixar', () => {
    const { container } = render(<VideoPlayer item={item('recorded')} />)
    fireEvent.error(container.querySelector('video')!)
    expect(screen.getByText(/Em Sobre, toque em Baixar vídeos/)).toBeInTheDocument()
  })
})
