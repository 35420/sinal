import { paths } from '../../app/routes'
import { ChoiceButton } from '../../components/ChoiceButton'
import { PageLayout } from '../../components/PageLayout'
import { sinceOptions } from '../../content'
import { useComplaint } from '../../store/complaint'
import { useStepFlow } from './useStepFlow'

export function SinceStep() {
  const { step, back, goNext } = useStepFlow(paths.complaintSince)
  const since = useComplaint((s) => s.since)
  const setSince = useComplaint((s) => s.setSince)

  return (
    <PageLayout title="Desde quando?" backTo={back} step={step}>
      <ul className="flex flex-col gap-3">
        {sinceOptions.map((option) => (
          <li key={option.id}>
            <ChoiceButton
              label={option.labelPt}
              pictogram={option.pictogram}
              selected={since === option.id}
              onClick={() => {
                setSince(option.id)
                goNext()
              }}
            />
          </li>
        ))}
      </ul>
    </PageLayout>
  )
}
