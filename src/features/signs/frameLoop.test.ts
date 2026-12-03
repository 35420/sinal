import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_FAILURES, watchFrames } from './frameLoop'

const fakeVideo = () => ({ readyState: 4, currentTime: 0 }) as HTMLVideoElement

describe('watchFrames', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('analisa cada quadro uma vez só', () => {
    const video = fakeVideo()
    const process = vi.fn()
    const stop = watchFrames(video, process)
    vi.advanceTimersByTime(100)
    expect(process).toHaveBeenCalledTimes(1) // o mesmo quadro parado
    video.currentTime = 1
    vi.advanceTimersByTime(100)
    expect(process).toHaveBeenCalledTimes(2)
    stop()
  })

  it('se chegou um quadro novo durante a análise, não espera a tela redesenhar', () => {
    const video = fakeVideo()
    let frames = 0
    const stop = watchFrames(video, () => {
      frames++
      if (frames < 4) video.currentTime += 1
    })
    vi.advanceTimersByTime(5) // menos que um redesenho de tela (16 ms)
    expect(frames).toBe(4)
    stop()
  })

  it('uma falha num quadro não para a câmera', () => {
    const video = fakeVideo()
    let calls = 0
    const stop = watchFrames(video, () => {
      calls++
      if (calls === 1) throw new Error('falha do MediaPipe num quadro')
    })
    vi.advanceTimersByTime(50)
    expect(calls).toBe(1)
    video.currentTime = 1
    vi.advanceTimersByTime(100)
    expect(calls).toBe(2)
    stop()
  })

  it('para quando a câmera desliga, mesmo de dentro da análise', () => {
    const video = fakeVideo()
    const process = vi.fn(() => {
      video.currentTime += 1
      if (process.mock.calls.length === 2) stop()
    })
    const stop = watchFrames(video, process)
    vi.advanceTimersByTime(200)
    expect(process).toHaveBeenCalledTimes(2)
  })

  it('muitas falhas seguidas avisam, uma vez só, em vez de congelar a câmera', async () => {
    const video = fakeVideo()
    const onStuck = vi.fn()
    let bad = true
    const process = vi.fn(() => {
      video.currentTime += 1
      return bad ? Promise.reject(new Error('placa de vídeo perdida')) : Promise.resolve()
    })
    const stop = watchFrames(video, process, onStuck)
    await vi.advanceTimersByTimeAsync(5)
    expect(onStuck).toHaveBeenCalledTimes(1)
    expect(process).toHaveBeenCalledTimes(MAX_FAILURES)
    expect(onStuck.mock.calls[0]![0]).toEqual(new Error('placa de vídeo perdida'))
    bad = false
    stop()
  })

  it('análise em segundo plano: espera terminar antes de mandar outro quadro', async () => {
    const video = fakeVideo()
    const finish: (() => void)[] = []
    const process = vi.fn(() => new Promise<void>((resolve) => finish.push(resolve)))
    const stop = watchFrames(video, process)
    await vi.advanceTimersByTimeAsync(5)
    video.currentTime = 1
    await vi.advanceTimersByTimeAsync(100)
    expect(process).toHaveBeenCalledTimes(1)
    finish[0]!()
    await vi.advanceTimersByTimeAsync(5)
    expect(process).toHaveBeenCalledTimes(2)
    stop()
    finish[1]!()
    video.currentTime = 2
    await vi.advanceTimersByTimeAsync(100)
    expect(process).toHaveBeenCalledTimes(2)
  })
})
