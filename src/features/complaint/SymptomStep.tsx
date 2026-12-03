import { useNavigate } from 'react-router'
import { paths } from '../../app/routes'
import { Button, LinkButton } from '../../components/Button'
import { ChoiceButton } from '../../components/ChoiceButton'
import { AlertIcon } from '../../components/icons'
import { PageLayout } from '../../components/PageLayout'
import { symptoms, type Symptom } from '../../content'
import { useComplaint } from '../../store/complaint'
import { ContinueBar } from './ContinueBar'
import { splitByRegion } from './symptomOrder'
import { useStepFlow } from './useStepFlow'

function SymptomGrid({
  items,
  selected,
  onToggle,
}: {
  items: Symptom[]
  selected: string[]
  onToggle: (id: string) => void
}) {
  return (
    <ul className="choice-grid">
      {items.map((symptom) => (
        <li key={symptom.id}>
          <ChoiceButton
            label={symptom.labelPt}
            pictogram={symptom.pictogram}
            selected={selected.includes(symptom.id)}
            onClick={() => onToggle(symptom.id)}
          />
        </li>
      ))}
    </ul>
  )
}

export function SymptomStep() {
  const { step, back, goNext } = useStepFlow(paths.complaintWhat)
  const regionIds = useComplaint((s) => s.regionIds)
  const selected = useComplaint((s) => s.symptomIds)
  const toggleSymptom = useComplaint((s) => s.toggleSymptom)
  const { first, others } = splitByRegion(symptoms, regionIds)
  const navigate = useNavigate()
  // Sintoma de alerta: avisa NA HORA (antes, o aviso só aparecia 3 telas depois,
  // na tela do profissional). Mesmos sintomas marcados como alerta no conteúdo.
  const alerts = symptoms.filter((s) => s.redFlag && selected.includes(s.id)).map((s) => s.labelPt)

  return (
    <PageLayout title="O que você sente?" subtitle="Toque em um ou mais." backTo={back} step={step}>
      {alerts.length > 0 && (
        <div role="alert" className="flex gap-3 rounded-2xl bg-urgent p-4 text-paper shadow-sm">
          <AlertIcon className="mt-1 shrink-0 text-[2rem]" />
          <div className="flex flex-col gap-3">
            <p className="text-title font-bold">Sintoma de alerta marcado: {alerts.join(', ')}.</p>
            <p className="text-xl">
              Precisa de ajuda agora? Toque em URGENTE. Se há um profissional com você, mostre já.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <LinkButton to={paths.urgent} variant="neutral" icon={<AlertIcon />}>
                URGENTE
              </LinkButton>
              <Button variant="neutral" onClick={() => void navigate(paths.professional)}>
                Mostrar ao profissional agora
              </Button>
            </div>
          </div>
        </div>
      )}
      <SymptomGrid items={first} selected={selected} onToggle={toggleSymptom} />
      {others.length > 0 && (
        <section aria-labelledby="other-symptoms" className="flex flex-col gap-3">
          <h2 id="other-symptoms" className="mt-2 text-xl font-bold">
            Outros
          </h2>
          <SymptomGrid items={others} selected={selected} onToggle={toggleSymptom} />
        </section>
      )}
      <ContinueBar onContinue={goNext} />
    </PageLayout>
  )
}
