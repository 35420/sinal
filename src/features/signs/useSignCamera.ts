import { HolisticLandmarker } from '@mediapipe/tasks-vision'
import { useCallback, useEffect, useRef, useState } from 'react'
import { watchFrames } from './frameLoop'
import { cameraErrorState, describeError, type CameraState } from './cameraErrors'
import { createHolistic, toFramePoints, type Delegate } from './holistic'
import {
  dropLive,
  grab,
  loadLive,
  measureModes,
  type LiveHolistic,
  type Measured,
} from './liveHolistic'
import {
  meanLuma,
  QualityTracker,
  type FramePoints,
  type Point,
  type QualityIssue,
} from './quality'

export type { CameraState }

export type CameraStats = {
  issues: QualityIssue[]
  fps: number
  /** Tempo médio do MediaPipe por quadro, em milissegundos. */
  inferenceMs: number
  delegate: Delegate | null
  /** O MediaPipe roda em segundo plano (a tela não trava). */
  background: boolean
  /** Quadros por segundo que a câmera entrega e tamanho da imagem. */
  camera: { fps: number; width: number; height: number } | null
}

/** Vídeos de arquivo: quadros analisados por segundo (igual ao treino em Python). */
export const FILE_FPS = 15

/** Pula o vídeo para `time`. `onCancel` recebe um jeito de soltar a espera (ao desligar). */
function seekTo(
  video: HTMLVideoElement,
  time: number,
  onCancel: (cancel: () => void) => void,
): Promise<void> {
  return new Promise((resolve) => {
    onCancel(resolve)
    video.onseeked = () => resolve()
    video.currentTime = time
  })
}

const emptyStats: CameraStats = {
  issues: [],
  fps: 0,
  inferenceMs: 0,
  delegate: null,
  background: false,
  camera: null,
}

/** Quadros que a câmera já entregou (0 se o navegador não conta). */
const deliveredFrames = (video: HTMLVideoElement) =>
  video.getVideoPlaybackQuality?.().totalVideoFrames ?? 0

type Connection = { start: number; end: number }

/** Todas as linhas num traço só: bem mais leve que um traço por linha. */
function drawLines(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  connections: readonly Connection[],
  color: string,
  width: number,
) {
  const { width: w, height: h } = ctx.canvas
  ctx.beginPath()
  for (const { start, end } of connections) {
    const a = points[start]
    const b = points[end]
    if (!a || !b) continue
    ctx.moveTo(a.x * w, a.y * h)
    ctx.lineTo(b.x * w, b.y * h)
  }
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function drawDots(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  fill: string,
  radius: number,
) {
  const { width: w, height: h } = ctx.canvas
  ctx.beginPath()
  for (const p of points) {
    ctx.moveTo(p.x * w + radius, p.y * h)
    ctx.arc(p.x * w, p.y * h, radius, 0, 2 * Math.PI)
  }
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 4
  ctx.stroke()
}

function draw(ctx: CanvasRenderingContext2D, frame: FramePoints) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  if (frame.pose) {
    drawLines(ctx, frame.pose, HolisticLandmarker.POSE_CONNECTIONS, '#FFFFFF', 3)
    drawDots(ctx, frame.pose, '#0B4F8A', '#FFFFFF', 3)
  }
  for (const hand of [frame.leftHand, frame.rightHand]) {
    if (!hand) continue
    drawLines(ctx, hand, HolisticLandmarker.HAND_CONNECTIONS, '#FDE68A', 4)
    drawDots(ctx, hand, '#111827', '#FDE68A', 4)
  }
}

/**
 * Câmera + MediaPipe Holistic: liga a câmera (só quando a pessoa toca no botão),
 * desenha os pontos do corpo e das mãos e mede luz, enquadramento e velocidade.
 * Nada é gravado nem enviado: cada quadro é processado e descartado.
 */
/** Recebe os pontos de cada quadro e a proporção da imagem (largura / altura). */
export type FrameListener = (points: FramePoints, aspect: number) => void

export type Source = 'camera' | 'file'

/** 'user' = câmera da frente (selfie); 'environment' = câmera de trás. */
export type Facing = 'user' | 'environment'

const FACING_KEY = 'sinalsaude.signs.facing'

function savedFacing(): Facing {
  try {
    return localStorage.getItem(FACING_KEY) === 'environment' ? 'environment' : 'user'
  } catch {
    return 'user'
  }
}

/** Há mais de uma câmera? (Só dá para saber depois da permissão.) */
async function hasSeveralCameras(): Promise<boolean> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    return devices.filter((device) => device.kind === 'videoinput').length > 1
  } catch {
    return false
  }
}

export function useSignCamera(onFrame?: FrameListener, onFileEnded?: () => void) {
  const onFrameRef = useRef(onFrame)
  const onEndedRef = useRef(onFileEnded)
  useEffect(() => {
    onFrameRef.current = onFrame
    onEndedRef.current = onFileEnded
  }, [onFrame, onFileEnded])
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileUrlRef = useRef<string | null>(null)
  const stopLoopRef = useRef<(() => void) | null>(null)
  const [state, setState] = useState<CameraState>('idle')
  const [source, setSource] = useState<Source>('camera')
  const [stats, setStats] = useState<CameraStats>(emptyStats)
  const [facing, setFacing] = useState<Facing>(savedFacing)
  const facingRef = useRef(facing)
  const [canFlip, setCanFlip] = useState(false)
  /** Largura / altura da imagem (celular em pé costuma dar 3:4), para não cortar nada. */
  const [aspect, setAspect] = useState(4 / 3)
  /** Detalhe técnico do último erro (para diagnóstico; não tem dado pessoal). */
  const [errorDetail, setErrorDetail] = useState<string | null>(null)

  /**
   * "Vez" da câmera: muda a cada desligar/ligar/sair da tela. Um `start` ou
   * `startFile` que ainda estava esperando (permissão, carregamento, vídeo)
   * percebe que ficou velho e para sozinho, sem ligar a câmera escondida.
   */
  const turnRef = useRef(0)
  /** Solta uma espera pendente do vídeo de arquivo (pular quadro, abrir arquivo). */
  const cancelWaitRef = useRef<(() => void) | null>(null)

  const release = useCallback(() => {
    turnRef.current += 1
    cancelWaitRef.current?.()
    cancelWaitRef.current = null
    setCanFlip(false)
    stopLoopRef.current?.()
    stopLoopRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    const video = videoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
      video.removeAttribute('src')
    }
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current)
    fileUrlRef.current = null
  }, [])

  const stop = useCallback(() => {
    release()
    setState('idle')
    setStats(emptyStats)
  }, [release])

  /** Processa os quadros do <video> (câmera ou arquivo) até parar. */
  const runLoop = useCallback(
    (video: HTMLVideoElement, canvas: HTMLCanvasElement, holistic: LiveHolistic) => {
      const turn = turnRef.current
      const ctx = canvas.getContext('2d')
      const lumaCanvas = document.createElement('canvas')
      lumaCanvas.width = 32
      lumaCanvas.height = 24
      const lumaCtx = lumaCanvas.getContext('2d', { willReadFrequently: true })
      const tracker = new QualityTracker()
      let frames = 0
      let inferenceTotal = 0
      let windowStart = performance.now()
      let delivered = deliveredFrames(video)
      let issues: QualityIssue[] = []

      const processFrame = async () => {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
          setAspect(video.videoWidth / video.videoHeight)
        }

        // Luz: medida a cada 10 quadros, numa cópia bem pequena da imagem.
        let luma: number | null = null
        if (frames % 10 === 0 && lumaCtx) {
          lumaCtx.drawImage(video, 0, 0, 32, 24)
          luma = meanLuma(lumaCtx.getImageData(0, 0, 32, 24).data)
        }

        const frameAspect = video.videoWidth / video.videoHeight
        const image = await grab(holistic, video)
        const { points, ms } = await holistic.detect(image, performance.now())
        // Desligada ou trocada enquanto este quadro era analisado: joga fora.
        if (turnRef.current !== turn) return
        if (ctx) draw(ctx, points)
        onFrameRef.current?.(points, frameAspect)
        issues = tracker.push(points, luma)
        inferenceTotal += ms
        frames++

        // Atualiza a tela 2 vezes por segundo (não a cada quadro).
        const elapsed = performance.now() - windowStart
        if (elapsed >= 500) {
          setStats({
            issues,
            fps: Math.round((frames * 1000) / elapsed),
            inferenceMs: Math.round(inferenceTotal / frames),
            delegate: holistic.delegate,
            background: holistic.background,
            camera: {
              fps: Math.round(((deliveredFrames(video) - delivered) * 1000) / elapsed),
              width: video.videoWidth,
              height: video.videoHeight,
            },
          })
          delivered = deliveredFrames(video)
          frames = 0
          inferenceTotal = 0
          windowStart = performance.now()
        }
      }
      stopLoopRef.current = watchFrames(video, processFrame, (error) => {
        void dropLive() // ao ligar de novo, começa do zero
        setErrorDetail(describeError(error))
        release()
        setState('error')
      })
    },
    [release],
  )

  const start = useCallback(async () => {
    const wanted = facingRef.current
    release()
    const turn = turnRef.current
    const stale = () => turnRef.current !== turn
    setSource('camera')
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('unsupported')
      return
    }
    setState('starting')
    setErrorDetail(null)
    // Em paralelo: o MediaPipe continua carregando enquanto a pessoa responde
    // ao pedido de permissão da câmera (antes era um depois do outro).
    const holisticReady = loadLive()
    holisticReady.catch(() => undefined)
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: wanted,
          width: { ideal: 640 },
          height: { ideal: 480 },
          // Sem pedir, alguns celulares entregam só 15 quadros por segundo.
          frameRate: { ideal: 30 },
        },
      })
    } catch (error) {
      if (stale()) return
      setErrorDetail(describeError(error))
      setState(cameraErrorState(error))
      return
    }
    if (stale()) {
      // Desligou ou saiu da tela enquanto o celular pedia a permissão.
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    streamRef.current = stream
    void hasSeveralCameras().then((several) => {
      if (streamRef.current === stream) setCanFlip(several)
    })
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) {
      release()
      return
    }
    video.loop = false
    video.srcObject = stream
    await video.play().catch(() => undefined)
    if (stale()) return
    setState('loading_model')
    let holistic: LiveHolistic
    try {
      holistic = await holisticReady
    } catch (error) {
      if (stale()) return
      setErrorDetail(describeError(error))
      release()
      setState('error')
      return
    }
    if (stale()) return // desligada enquanto carregava
    setState('running')
    runLoop(video, canvas, holistic)
  }, [release, runLoop])

  /**
   * Troca entre a câmera da frente e a de trás (por exemplo, o profissional
   * aponta o celular para o paciente). Os pontos são os mesmos nas duas: só a
   * imagem na tela deixa de ser espelhada. A escolha fica salva no aparelho.
   */
  const flip = useCallback(() => {
    const next: Facing = facingRef.current === 'user' ? 'environment' : 'user'
    facingRef.current = next
    setFacing(next)
    try {
      localStorage.setItem(FACING_KEY, next)
    } catch {
      // sem armazenamento: vale só até fechar a tela
    }
    if (streamRef.current) void start()
  }, [start])

  const [measuring, setMeasuring] = useState(false)
  const [measured, setMeasured] = useState<Measured | null>(null)

  /**
   * Mede placa de vídeo e processador com a câmera ligada, guarda o mais rápido
   * deste aparelho e religa a análise.
   */
  const measure = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !stopLoopRef.current) return
    const turn = turnRef.current
    stopLoopRef.current()
    stopLoopRef.current = null
    setMeasuring(true)
    try {
      const result = await measureModes(video, () => turnRef.current === turn)
      if (result) setMeasured(result)
      const holistic = await loadLive()
      if (turnRef.current === turn) runLoop(video, canvas, holistic)
    } catch (error) {
      if (turnRef.current !== turn) return
      setErrorDetail(describeError(error))
      release()
      setState('error')
    } finally {
      setMeasuring(false)
    }
  }, [release, runLoop])

  /**
   * Testar com um vídeo do aparelho. Para dar o mesmo resultado em qualquer
   * aparelho (rápido ou lento) e igual ao treino em Python, o vídeo é analisado
   * quadro a quadro, a FILE_FPS quadros por segundo, com um MediaPipe novo para
   * cada vídeo. O arquivo é lido só neste aparelho; nada é enviado.
   */
  const startFile = useCallback(
    async (file: File) => {
      release()
      const turn = turnRef.current
      const stale = () => turnRef.current !== turn
      const register = (cancel: () => void) => {
        cancelWaitRef.current = cancel
      }
      setSource('file')
      setErrorDetail(null)
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) return
      const url = URL.createObjectURL(file)
      fileUrlRef.current = url
      video.loop = false
      video.pause()
      video.src = url
      setState('loading_model')
      let holistic: Awaited<ReturnType<typeof createHolistic>>
      try {
        if (video.readyState < 1) {
          await new Promise<void>((resolve, reject) => {
            register(resolve)
            video.onloadedmetadata = () => resolve()
            video.onerror = () => reject(new Error('não foi possível abrir o vídeo'))
          })
        }
        // Um de cada vez: a câmera e o vídeo baixando o mesmo arquivo de 14 MB ao mesmo tempo
        // faz o cache do navegador falhar (ERR_CACHE_WRITE_FAILURE).
        await loadLive().catch(() => undefined)
        // Processador (CPU), como na extração do treino em Python: mesmo tipo de cálculo.
        if (stale()) return
        holistic = await createHolistic('CPU')
      } catch (error) {
        if (stale()) return
        setErrorDetail(describeError(error))
        setState('error')
        return
      }
      if (stale()) {
        holistic.landmarker.close()
        return
      }
      const ctx = canvas.getContext('2d')
      const started = performance.now()
      let frames = 0
      let inferenceTotal = 0
      setState('running')
      try {
        const step = 1 / FILE_FPS
        for (let i = 0; i * step < video.duration; i++) {
          if (stale()) return // desligou, saiu ou escolheu outro vídeo/câmera
          await seekTo(video, i * step, register)
          if (stale()) return
          if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth
          if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight
          const t0 = performance.now()
          holistic.landmarker.detectForVideo(video, Math.round((i * 1000) / FILE_FPS), (result) => {
            const points = toFramePoints(result)
            if (ctx) draw(ctx, points)
            onFrameRef.current?.(points, video.videoWidth / video.videoHeight)
          })
          inferenceTotal += performance.now() - t0
          frames++
        }
      } catch (error) {
        if (stale()) return
        setErrorDetail(describeError(error))
        setState('error')
        return
      } finally {
        holistic.landmarker.close()
      }
      const elapsed = performance.now() - started
      setStats({
        ...emptyStats,
        fps: Math.round((frames * 1000) / Math.max(elapsed, 1)),
        inferenceMs: Math.round(inferenceTotal / Math.max(frames, 1)),
        delegate: holistic.delegate,
      })
      setState('idle')
      onEndedRef.current?.()
    },
    [release],
  )

  // Começa a carregar o MediaPipe assim que a tela abre, antes do toque em
  // "Ligar câmera". Fica guardado para quando a câmera ligar.
  useEffect(() => {
    loadLive().catch(() => undefined)
  }, [])

  // Desliga a câmera ao sair da tela.
  useEffect(() => release, [release])

  return {
    videoRef,
    canvasRef,
    state,
    source,
    stats,
    errorDetail,
    facing,
    canFlip,
    aspect,
    start,
    startFile,
    stop,
    flip,
    measure,
    measuring,
    measured,
  }
}
