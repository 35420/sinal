import { useCallback, useEffect, useRef, useState } from 'react'
import {
  decide,
  topCandidates,
  type Candidate,
  type Decision,
  type SignModelMeta,
} from './decision'
import { preprocessSequence } from './preprocess'
import type { FramePoints } from './quality'
import { MAX_FRAMES, SignSegmenter } from './segmenter'
import { loadSignModel, ModelUnavailableError, type SignModel } from './signModel'
import { spelledLabel } from './spelling'
import { useSpelling } from './useSpelling'

const MAX_EXAMPLE_FRAMES = 300

export type ModelState = 'loading' | 'ready' | 'not_trained' | 'error'
export type RecognitionMode = 'manual' | 'auto' | 'letters'

/**
 * Junta câmera e modelo: grava a sequência de pontos (por botão ou sozinho),
 * pré-processa igual ao treino, classifica e decide (ou "não reconheci").
 * Os pontos ficam só na memória e são descartados depois de cada sinal.
 */
export function useRecognizer() {
  const [modelState, setModelState] = useState<ModelState>('loading')
  const [meta, setMeta] = useState<SignModelMeta | null>(null)
  const [mode, setMode] = useState<RecognitionMode>('manual')
  const [recording, setRecording] = useState(false)
  const [decision, setDecision] = useState<Decision | null>(null)
  const [lastMs, setLastMs] = useState<number | null>(null)
  const [words, setWords] = useState<string[]>([])
  /**
   * Sinal reconhecido esperando a pessoa confirmar. Só entra na frase com "Sim":
   * o app pode errar, e não entende a expressão do rosto (negação e pergunta muitas vezes são
   * feitas com o rosto: "NÃO TER ALERGIA" poderia virar "ALERGIA").
   */
  const [candidates, setCandidates] = useState<Candidate[]>([])
  /** Último sinal que a pessoa confirmou (pode não ser o que o app achou). */
  const [confirmed, setConfirmed] = useState<string | null>(null)

  // Letra por letra: por enquanto, só na versão de teste.
  const spelling = useSpelling(meta?.experimental === true)
  const { onFrame: onLetterFrame, pause: pauseSpelling } = spelling

  const modelRef = useRef<SignModel | null>(null)
  const framesRef = useRef<FramePoints[] | null>(null)
  const aspectRef = useRef(4 / 3)
  const modeRef = useRef<RecognitionMode>('manual')
  const segmenter = useRef(new SignSegmenter())
  const busy = useRef(false)
  /** Testando com um arquivo: junta todos os quadros do vídeo, do começo ao fim. */
  const fileRef = useRef<FramePoints[] | null>(null)
  /** Gravando um exemplo para o treino (modo "gravar exemplos"): junta os quadros. */
  const exampleRef = useRef<FramePoints[] | null>(null)

  useEffect(() => {
    let active = true
    loadSignModel()
      .then((model) => {
        if (!active) return
        modelRef.current = model
        setMeta(model.meta)
        setModelState('ready')
      })
      .catch((error) => {
        if (active) setModelState(error instanceof ModelUnavailableError ? 'not_trained' : 'error')
      })
    return () => {
      active = false
    }
  }, [])

  const classify = useCallback(async (frames: FramePoints[]) => {
    const model = modelRef.current
    if (!model || busy.current) return
    busy.current = true
    setConfirmed(null)
    try {
      const sequence = preprocessSequence(
        frames,
        aspectRef.current,
        undefined,
        model.meta.preprocessVersion,
      )
      if (!sequence) {
        setDecision({ kind: 'unsure', best: '', confidence: 0 })
        return
      }
      const started = performance.now()
      const probabilities = await model.classify(sequence)
      setLastMs(Math.round(performance.now() - started))
      const result = decide(probabilities, model.meta)
      setDecision(result)
      // Sugestões para a pessoa escolher: o mais provável e mais dois. Também quando
      // a certeza é baixa ("é algum destes?"). Se o mais provável é "nenhum sinal",
      // não sugere nada.
      setCandidates(result.kind === 'none' ? [] : topCandidates(probabilities, model.meta, 3))
    } catch {
      // Falha ao analisar: avisa como "não reconheci" em vez de sumir sem aviso.
      setDecision({ kind: 'unsure', best: '', confidence: 0 })
      setCandidates([])
    } finally {
      busy.current = false
    }
  }, [])

  /** Chamado pela câmera a cada quadro (fora do ciclo do React). */
  const onFrame = useCallback(
    (points: FramePoints, aspect: number) => {
      aspectRef.current = aspect
      if (fileRef.current) {
        fileRef.current.push(points)
        return
      }
      if (exampleRef.current) {
        // Teto de segurança (~10 s a 30 quadros/s): um exemplo é um sinal só.
        if (exampleRef.current.length < MAX_EXAMPLE_FRAMES) exampleRef.current.push(points)
        return
      }
      if (modeRef.current === 'letters') {
        onLetterFrame(points, aspect)
        return
      }
      if (modeRef.current === 'auto') {
        const wasRecording = segmenter.current.isRecording
        const sequence = segmenter.current.push(points, performance.now(), aspect)
        if (segmenter.current.isRecording !== wasRecording)
          setRecording(segmenter.current.isRecording)
        if (sequence) void classify(sequence)
        return
      }
      const frames = framesRef.current
      if (!frames) return
      frames.push(points)
      if (frames.length >= MAX_FRAMES) {
        framesRef.current = null
        setRecording(false)
        void classify(frames)
      }
    },
    [classify, onLetterFrame],
  )

  const startRecording = () => {
    setDecision(null)
    setConfirmed(null)
    setCandidates([])
    framesRef.current = []
    setRecording(true)
  }

  const stopRecording = () => {
    const frames = framesRef.current
    framesRef.current = null
    setRecording(false)
    if (frames) void classify(frames)
  }

  const changeMode = (next: RecognitionMode) => {
    modeRef.current = next
    pauseSpelling()
    framesRef.current = null
    segmenter.current.reset()
    setRecording(false)
    setDecision(null)
    setConfirmed(null)
    setCandidates([])
    setMode(next)
  }

  const beginFile = () => {
    setDecision(null)
    setConfirmed(null)
    setCandidates([])
    framesRef.current = null
    segmenter.current.reset()
    setRecording(false)
    fileRef.current = []
  }

  /**
   * Para de receber quadros do vídeo de arquivo e da gravação (vídeo interrompido,
   * câmera desligada ou trocada). Sem isso, a câmera ficava presa no "modo vídeo".
   */
  const resetInput = useCallback(() => {
    fileRef.current = null
    exampleRef.current = null
    framesRef.current = null
    segmenter.current.reset()
    setRecording(false)
    pauseSpelling()
  }, [pauseSpelling])

  /** Começa a gravar um exemplo (sem classificar). */
  const startExample = () => {
    framesRef.current = null
    segmenter.current.reset()
    exampleRef.current = []
    setRecording(true)
  }

  /** Para e devolve os quadros do exemplo (ou null se não estava gravando). */
  const stopExample = (): { frames: FramePoints[]; aspect: number } | null => {
    const frames = exampleRef.current
    exampleRef.current = null
    setRecording(false)
    return frames ? { frames, aspect: aspectRef.current } : null
  }

  const finishFile = () => {
    const frames = fileRef.current
    fileRef.current = null
    if (frames) void classify(frames)
  }

  return {
    beginFile,
    finishFile,
    resetInput,
    startExample,
    stopExample,
    modelState,
    meta,
    mode,
    changeMode,
    recording,
    startRecording,
    stopRecording,
    decision,
    lastMs,
    words,
    candidates,
    confirmed,
    /** A pessoa escolheu o sinal certo entre as sugestões: ele entra na frase. */
    confirmPending: (label: string) => {
      setWords((list) => [...list, label])
      setConfirmed(label)
      setCandidates([])
      setDecision(null)
    },
    /** "Nenhum destes": descarta. */
    rejectPending: () => {
      setCandidates([])
      setDecision(null)
    },
    spelling,
    /** Palavra soletrada e confirmada pela pessoa. */
    addSpelled: (letters: string[]) => setWords((list) => [...list, spelledLabel(letters)]),
    removeLast: () => setWords((list) => list.slice(0, -1)),
    clearWords: () => setWords([]),
    onFrame,
  }
}
