import { useCallback, useEffect, useRef, type PointerEvent } from 'react'
import type { Point, Stroke } from '../../store/board'

type DrawingCanvasProps = {
  strokes: Stroke[]
  onStroke: (stroke: Stroke) => void
}

const LINE_WIDTH = 4
const INK = '#111827'

/**
 * Área de desenho com o dedo (ou mouse/caneta). Os pontos são guardados
 * de 0 a 1, então o desenho se ajusta quando a tela gira ou muda de tamanho.
 */
export function DrawingCanvas({ strokes, onStroke }: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const current = useRef<Stroke | null>(null)

  const toPoint = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    }
  }

  const drawStroke = useCallback((ctx: CanvasRenderingContext2D, stroke: Stroke) => {
    const { width, height } = ctx.canvas.getBoundingClientRect()
    const [first, ...rest] = stroke
    if (!first) return
    ctx.beginPath()
    ctx.moveTo(first.x * width, first.y * height)
    // Um toque sem arrastar vira um ponto.
    if (rest.length === 0) ctx.lineTo(first.x * width + 0.1, first.y * height)
    for (const point of rest) ctx.lineTo(point.x * width, point.y * height)
    ctx.stroke()
  }, [])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const rect = canvas.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(rect.width * dpr)
    canvas.height = Math.round(rect.height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineWidth = LINE_WIDTH
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = INK
    for (const stroke of strokes) drawStroke(ctx, stroke)
    if (current.current) drawStroke(ctx, current.current)
  }, [strokes, drawStroke])

  useEffect(() => {
    redraw()
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(redraw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [redraw])

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    current.current = [toPoint(event)]
    redraw()
  }

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const stroke = current.current
    const ctx = canvasRef.current?.getContext('2d')
    if (!stroke || !ctx) return
    const previous = stroke.at(-1)
    const point = toPoint(event)
    stroke.push(point)
    if (previous) drawStroke(ctx, [previous, point])
  }

  const finish = () => {
    if (current.current) onStroke(current.current)
    current.current = null
  }

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Área de desenho. Desenhe com o dedo."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      className="h-[60vh] min-h-64 w-full touch-none rounded-2xl border-2 border-line bg-paper"
    />
  )
}
