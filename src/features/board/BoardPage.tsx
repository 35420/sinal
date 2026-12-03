import { useId, useState } from 'react'
import { paths } from '../../app/routes'
import { useBackTo } from '../../app/useBackTo'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { TrashIcon } from '../../components/icons'
import { PageLayout } from '../../components/PageLayout'
import { ToggleGroup } from '../../components/ToggleGroup'
import { useBoard } from '../../store/board'
import { DrawingCanvas } from './DrawingCanvas'

/**
 * Quadro para paciente e profissional escreverem ou desenharem.
 * Nada é salvo no aparelho: fica só na memória até encerrar o atendimento.
 */
export function BoardPage() {
  const backTo = useBackTo(paths.home)
  const textId = useId()
  const board = useBoard()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const isText = board.mode === 'text'
  const isEmpty = isText ? board.text.trim() === '' : board.strokes.length === 0

  return (
    <PageLayout title="Escrever ou desenhar" backTo={backTo}>
      {/*
       * "Limpar" na mesma linha de Escrever/Desenhar: fica sempre à vista e
       * sobra mais altura para o quadro. Em tela estreita demais, desce de linha.
       */}
      <div className="flex flex-wrap items-stretch gap-3">
        <div className="min-w-[13rem] flex-1">
          <ToggleGroup
            label="Escolha"
            value={board.mode}
            onChange={board.setMode}
            options={[
              { value: 'text', label: 'Escrever' },
              { value: 'draw', label: 'Desenhar' },
            ]}
          />
        </div>
        <Button
          variant="neutral"
          icon={<TrashIcon />}
          disabled={isEmpty}
          aria-label={isText ? 'Limpar texto' : 'Limpar desenho'}
          onClick={() => setConfirmOpen(true)}
          className="w-28! grow justify-center sm:grow-0"
        >
          Limpar
        </Button>
      </div>

      {isText ? (
        <div className="flex flex-1 flex-col gap-2">
          <label htmlFor={textId} className="font-bold">
            Escreva aqui
          </label>
          <textarea
            id={textId}
            value={board.text}
            onChange={(event) => board.setText(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="min-h-[50vh] w-full flex-1 resize-y rounded-2xl border-2 border-line bg-paper p-3 text-title leading-snug"
          />
        </div>
      ) : (
        <DrawingCanvas strokes={board.strokes} onStroke={board.addStroke} />
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={isText ? 'Apagar o texto?' : 'Apagar o desenho?'}
        confirmLabel="Sim, apagar"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (isText) board.clearText()
          else board.clearDrawing()
          setConfirmOpen(false)
        }}
      />
    </PageLayout>
  )
}
