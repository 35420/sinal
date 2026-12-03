import { describe, expect, it, vi } from 'vitest'
import { loadFirst, median, modesFor, workerHolistic, type LiveHolistic } from './liveHolistic'

const points = { pose: null, leftHand: null, rightHand: null }

/** Worker de mentira: guarda as mensagens e deixa o teste responder. */
function fakeWorker() {
  const worker = {
    sent: [] as unknown[],
    onmessage: null as ((event: { data: unknown }) => void) | null,
    onerror: null as ((event: { message: string }) => void) | null,
    postMessage(message: unknown) {
      worker.sent.push(message)
    },
    terminate: vi.fn(),
  }
  return worker
}
const image = { close: () => undefined } as ImageBitmap

describe('workerHolistic', () => {
  const ready = async () => {
    const worker = fakeWorker()
    const loading = workerHolistic('GPU', () => worker as unknown as Worker)
    worker.onmessage!({ data: { type: 'ready' } })
    return { worker, live: await loading }
  }

  it('devolve os pontos na ordem em que os quadros foram mandados', async () => {
    const { worker, live } = await ready()
    const first = live.detect(image, 1)
    const second = live.detect(image, 2)
    worker.onmessage!({ data: { type: 'points', points, ms: 10 } })
    worker.onmessage!({ data: { type: 'points', points, ms: 20 } })
    expect((await first).ms).toBe(10)
    expect((await second).ms).toBe(20)
  })

  it('um quadro que falha não prende os próximos', async () => {
    const { worker, live } = await ready()
    const bad = live.detect(image, 1)
    worker.onmessage!({ data: { type: 'error', message: 'quadro ruim' } })
    await expect(bad).rejects.toThrow('quadro ruim')
    const good = live.detect(image, 2)
    worker.onmessage!({ data: { type: 'points', points, ms: 5 } })
    expect((await good).ms).toBe(5)
  })

  it('se não carregar, encerra o trabalho em segundo plano e avisa', async () => {
    const worker = fakeWorker()
    const loading = workerHolistic('GPU', () => worker as unknown as Worker)
    worker.onmessage!({ data: { type: 'error', message: 'sem placa de vídeo' } })
    await expect(loading).rejects.toThrow('sem placa de vídeo')
    expect(worker.terminate).toHaveBeenCalled()
  })

  it('se o segundo plano morrer, os próximos quadros falham logo, sem travar', async () => {
    const { worker, live } = await ready()
    const waiting = live.detect(image, 1)
    worker.onerror!({ message: 'memória' })
    await expect(waiting).rejects.toThrow()
    await expect(live.detect(image, 2)).rejects.toThrow()
  })

  it('desligar solta quem estava esperando', async () => {
    const { worker, live } = await ready()
    const waiting = live.detect(image, 1)
    live.close()
    await expect(waiting).rejects.toThrow()
    expect(worker.terminate).toHaveBeenCalled()
  })
})

describe('escolha do modo', () => {
  it('tenta a placa de vídeo primeiro, em segundo plano e depois na tela', () => {
    expect(modesFor(null).map((m) => `${m.delegate} ${m.background}`)).toEqual([
      'GPU true',
      'GPU false',
      'CPU true',
      'CPU false',
    ])
  })

  it('se a medição deste celular escolheu o processador, ele vem primeiro', () => {
    expect(modesFor('CPU')[0]).toEqual({ delegate: 'CPU', background: true })
    expect(modesFor('CPU')).toHaveLength(4)
  })

  it('usa o primeiro modo que funcionar', async () => {
    const works = { delegate: 'GPU', background: false } as LiveHolistic
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('navegador antigo'))
      .mockResolvedValueOnce(works)
    expect(await loadFirst(modesFor(null), load)).toBe(works)
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('se nenhum funcionar, mostra o último erro', async () => {
    const load = vi.fn().mockRejectedValue(new Error('sem memória'))
    await expect(loadFirst(modesFor(null), load)).rejects.toThrow('sem memória')
    expect(load).toHaveBeenCalledTimes(4)
  })

  it('mediana não se deixa levar por um quadro lento', () => {
    expect(median([50, 52, 900])).toBe(52)
  })
})
