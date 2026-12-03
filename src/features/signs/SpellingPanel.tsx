import { Button } from '../../components/Button'
import { CheckIcon } from '../../components/icons'
import type { useSpelling } from './useSpelling'
import { suggestWords } from './wordSuggest'

type Spelling = ReturnType<typeof useSpelling>

function LetterButtons({
  label,
  letters,
  suggested,
  onPick,
}: {
  label: string
  letters: string[]
  /** Letra em destaque: o movimento da mão parece o dela. */
  suggested?: string | undefined
  onPick: (letter: string) => void
}) {
  return (
    <div role="group" aria-label={label} className="mt-2 flex flex-wrap gap-2">
      {letters.map((letter) => (
        <button
          key={letter}
          type="button"
          onClick={() => onPick(letter)}
          className={`size-12 rounded-xl border-2 text-title font-bold active:brightness-90 ${
            letter === suggested ? 'border-primary bg-primary text-paper' : 'border-line bg-paper'
          }`}
        >
          {letter}
        </button>
      ))}
    </div>
  )
}

/** O que o app entendeu da última letra, e como corrigir com um toque. */
function LastReading({ spelling }: { spelling: Spelling }) {
  const { reading } = spelling
  if (!reading) return null
  if (reading.kind === 'letter') {
    return (
      <>
        <p className="font-bold">
          Entrou a letra <span className="text-[2.5rem] leading-tight">{reading.letter}</span>
        </p>
        <p className="mt-1">
          {reading.motion && (
            <>
              O movimento parece o da letra <strong>{reading.motion}</strong>.{' '}
            </>
          )}
          Era outra? Toque para trocar:
        </p>
        <LetterButtons
          label="Trocar a última letra"
          letters={reading.options}
          suggested={reading.motion}
          onPick={spelling.choose}
        />
      </>
    )
  }
  return (
    <>
      <p className="font-bold">
        {reading.motion
          ? `O movimento parece o da letra ${reading.motion}. Toque na letra certa:`
          : reading.kind === 'moving'
            ? 'Parece uma letra com movimento. Toque em qual foi:'
            : 'Não tenho certeza. Toque na letra certa, ou faça de novo:'}
      </p>
      <LetterButtons
        label="Qual letra foi?"
        letters={reading.options}
        suggested={reading.motion}
        onPick={spelling.choose}
      />
    </>
  )
}

/** Modo "Letra por letra": soletrar nomes, remédios e endereços. */
export function SpellingPanel({
  spelling,
  onWord,
}: {
  spelling: Spelling
  onWord: (letters: string[]) => void
}) {
  const { letters, meta } = spelling
  if (!meta) return null
  const empty = letters.length === 0
  const suggestions = suggestWords(letters)
  // Ç: a forma é a do C, com movimento. O modelo não conhece.
  const byTouch = [...meta.movingLetters, 'Ç']
  return (
    <div className="flex flex-col gap-4">
      <p>
        Levante a mão, faça a letra e <strong>segure parada</strong> um instante. Para repetir a
        mesma letra, mova a mão para o lado.
      </p>

      {/* Sempre no DOM: o leitor de tela anuncia a letra quando ela muda. */}
      <div role="status" aria-atomic="true">
        {spelling.reading && (
          <div className="rounded-2xl border-2 border-line bg-attention p-4 text-ink">
            <LastReading spelling={spelling} />
          </div>
        )}
      </div>

      <div>
        <h3 className="font-bold text-muted">Palavra</h3>
        <p
          className="min-h-14 rounded-xl bg-surface p-3 text-[2rem] leading-tight font-bold tracking-widest break-words"
          data-testid="spelled-word"
        >
          {empty ? (
            <span className="text-base tracking-normal text-muted">Nenhuma letra ainda.</span>
          ) : (
            letters.join('')
          )}
        </p>
      </div>

      {suggestions.length > 0 && (
        <div role="group" aria-label="Completar a palavra" className="flex flex-wrap gap-2">
          {suggestions.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => spelling.complete(word)}
              className="min-h-12 rounded-xl border-2 border-primary bg-primary-soft px-4 text-xl font-bold active:brightness-90"
            >
              {word}
            </button>
          ))}
        </div>
      )}

      <div>
        <p className="font-bold">Letras com movimento</p>
        <p className="text-muted">
          {spelling.suggestsMotion
            ? 'O app às vezes sugere uma destas, mas quem escolhe é você. Toque para colocar:'
            : 'O app ainda não reconhece estas. Toque para colocar:'}
        </p>
        <LetterButtons label="Letras com movimento" letters={byTouch} onPick={spelling.add} />
      </div>

      <Button
        variant="primary"
        icon={<CheckIcon />}
        disabled={empty}
        onClick={() => {
          onWord(letters)
          spelling.clear()
        }}
      >
        Colocar na frase
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="neutral" disabled={empty} onClick={spelling.removeLast}>
          Apagar letra
        </Button>
        <Button variant="neutral" disabled={empty} onClick={spelling.clear}>
          Limpar palavra
        </Button>
      </div>
    </div>
  )
}
