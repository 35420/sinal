import { Button } from '../../components/Button'
import { ArrowRightIcon } from '../../components/icons'

/** Botão Continuar fixo embaixo, ao alcance do polegar. */
export function ContinueBar({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="sticky bottom-0 z-10 short:static -mx-4 mt-auto border-t border-line/40 bg-paper px-4 pt-3 pb-[max(0.75rem,var(--safe-bottom))]">
      <Button variant="confirm" size="large" onClick={onContinue} icon={<ArrowRightIcon />}>
        Continuar
      </Button>
    </div>
  )
}
