import { useId } from 'react'
import { Link } from 'react-router'
import { paths } from '../../app/routes'
import { LinkButton } from '../../components/Button'
import { PageLayout } from '../../components/PageLayout'
import { regionById, sinceById, symptoms } from '../../content'
import { joinPt, NOT_INFORMED } from '../../lib/summary'
import { useComplaint } from '../../store/complaint'
import type { StepState } from './useStepFlow'

function ReviewCard({ title, value, editTo }: { title: string; value: string; editTo: string }) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="flex items-center gap-3 rounded-2xl border-2 border-line/40 bg-paper p-4"
    >
      <div className="min-w-0 flex-1">
        <h2 id={headingId} className="font-bold text-muted">
          {title}
        </h2>
        <p className="text-xl break-words">{value}</p>
      </div>
      <Link
        to={editTo}
        state={{ fromReview: true } satisfies StepState}
        aria-label={`Mudar: ${title}`}
        className="inline-flex min-h-12 shrink-0 items-center rounded-xl border-2 border-line bg-paper px-4 font-bold text-primary"
      >
        Mudar
      </Link>
    </section>
  )
}

export function ReviewStep() {
  const complaint = useComplaint()
  const inputId = useId()

  /** "Dor e falta de ar": só a primeira palavra da lista com maiúscula. */
  const sentence = (labels: string[]) =>
    joinPt(labels.map((label, i) => (i === 0 ? label : label.toLowerCase())))

  const where = sentence(complaint.regionIds.flatMap((id) => regionById.get(id)?.labelPt ?? []))
  const what = sentence(
    symptoms.filter((s) => complaint.symptomIds.includes(s.id)).map((s) => s.labelPt),
  )
  const since = complaint.since ? sinceById.get(complaint.since)?.labelPt : undefined

  return (
    <PageLayout title="Confira antes de mostrar" backTo={paths.complaintSince}>
      <ReviewCard title="Onde" value={where || NOT_INFORMED} editTo={paths.complaintWhere} />
      <ReviewCard title="O quê" value={what || NOT_INFORMED} editTo={paths.complaintWhat} />
      <ReviewCard
        title="Quanto incomoda"
        value={complaint.intensity === null ? NOT_INFORMED : `${complaint.intensity} de 10`}
        editTo={paths.complaintIntensity}
      />
      <ReviewCard
        title="Desde quando"
        value={since ?? NOT_INFORMED}
        editTo={paths.complaintSince}
      />

      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="font-bold">
          Tomei remédio (opcional)
        </label>
        <p id={`${inputId}-hint`}>Escreva o nome, se souber.</p>
        <input
          id={inputId}
          aria-describedby={`${inputId}-hint`}
          type="text"
          autoComplete="off"
          value={complaint.tookMedicine ?? ''}
          onChange={(event) => complaint.setTookMedicine(event.target.value)}
          className="min-h-12 rounded-xl border-2 border-line bg-paper px-3 text-xl"
        />
      </div>

      <div className="sticky bottom-0 z-10 short:static -mx-4 mt-auto border-t border-line/40 bg-paper px-4 pt-3 pb-[max(0.75rem,var(--safe-bottom))]">
        <LinkButton to={paths.professional} variant="confirm" size="large">
          Mostrar ao profissional
        </LinkButton>
      </div>
    </PageLayout>
  )
}
