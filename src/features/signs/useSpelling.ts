import { useCallback, useEffect, useRef, useState } from 'react'
import { loadAlphabetModel, type AlphabetModel } from './alphabetModel'
import { suggestMotion } from './letterMotion'
import type { FramePoints } from './quality'
import { LetterHold, raisedHand, readLetter, type AlphabetMeta, type Reading } from './spelling'

/**
 * Soletrar uma palavra, letra por letra. A letra lida entra na palavra em construção
 * (a pessoa pode trocar ou apagar); a palavra só vai para a frase quando ela confirma.
 * `enabled`: só carrega o modelo quando a versão do app tem o alfabeto.
 */
export function useSpelling(enabled: boolean) {
  const [meta, setMeta] = useState<AlphabetMeta | null>(null)
  const [suggestsMotion, setSuggestsMotion] = useState(false)
  const [letters, setLetters] = useState<string[]>([])
  const [reading, setReading] = useState<Reading | null>(null)
  const modelRef = useRef<AlphabetModel | null>(null)
  const hold = useRef(new LetterHold())
  const busy = useRef(false)

  useEffect(() => {
    if (!enabled) return
    let active = true
    loadAlphabetModel()
      .then((model) => {
        if (!active) return
        modelRef.current = model
        setMeta(model.meta)
        setSuggestsMotion(model.motion !== null)
      })
      .catch(() => undefined) // sem o modelo, a opção "Letra por letra" não aparece
    return () => {
      active = false
    }
  }, [enabled])

  /** Chamado pela câmera a cada quadro, só no modo "Letra por letra". */
  const onFrame = useCallback((points: FramePoints, aspect: number) => {
    const model = modelRef.current
    const hand = hold.current.push(raisedHand(points, aspect), performance.now())
    if (!hand || !model || busy.current) return
    const path = model.motion ? hold.current.movement(model.motion.windowMs) : []
    busy.current = true
    model
      .classify(hand)
      .then((probabilities) => {
        const result = suggestMotion(readLetter(probabilities, model.meta), path, model.motion)
        setReading(result)
        if (result.kind === 'letter') setLetters((list) => [...list, result.letter])
      })
      .catch(() => undefined) // falhou uma letra: a pessoa faz de novo
      .finally(() => {
        busy.current = false
      })
  }, [])

  /** Para de ler (troca de modo, câmera desligada), sem apagar a palavra. */
  const pause = useCallback(() => {
    hold.current.reset()
    setReading(null)
  }, [])

  return {
    meta,
    /** Esta versão tem os modelos das letras com movimento. */
    suggestsMotion,
    letters,
    reading,
    onFrame,
    pause,
    /** Toque numa letra: troca a que acabou de entrar, ou acrescenta. */
    choose: (letter: string) => {
      setLetters((list) =>
        reading?.kind === 'letter' ? [...list.slice(0, -1), letter] : [...list, letter],
      )
      setReading(null)
    },
    /** Botões das letras com movimento: sempre acrescenta. */
    add: (letter: string) => {
      setLetters((list) => [...list, letter])
      setReading(null)
    },
    /** Aceitou uma palavra sugerida: troca a que estava sendo soletrada. */
    complete: (word: string) => {
      setLetters([...word])
      setReading(null)
    },
    removeLast: () => {
      setLetters((list) => list.slice(0, -1))
      setReading(null)
    },
    clear: () => {
      setLetters([])
      setReading(null)
    },
  }
}
