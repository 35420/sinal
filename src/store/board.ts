import { create } from 'zustand'

export type Point = { x: number; y: number }
/** Um traço do desenho, com pontos de 0 a 1 (proporcionais ao quadro). */
export type Stroke = Point[]

type BoardState = {
  mode: 'text' | 'draw'
  text: string
  strokes: Stroke[]
  setMode: (mode: 'text' | 'draw') => void
  setText: (text: string) => void
  addStroke: (stroke: Stroke) => void
  clearText: () => void
  clearDrawing: () => void
  reset: () => void
}

/**
 * Quadro de escrever e desenhar. Fica só na memória (não é salvo no aparelho):
 * some ao fechar o app ou ao encerrar o atendimento.
 */
export const useBoard = create<BoardState>()((set) => ({
  mode: 'text',
  text: '',
  strokes: [],
  setMode: (mode) => set({ mode }),
  setText: (text) => set({ text }),
  addStroke: (stroke) => set((s) => ({ strokes: [...s.strokes, stroke] })),
  clearText: () => set({ text: '' }),
  clearDrawing: () => set({ strokes: [] }),
  reset: () => set({ mode: 'text', text: '', strokes: [] }),
}))
