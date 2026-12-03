import { useState } from 'react'
import { paths } from '../../app/routes'
import { ChoiceButton } from '../../components/ChoiceButton'
import { PageLayout } from '../../components/PageLayout'
import { ToggleGroup } from '../../components/ToggleGroup'
import { regionById, regions } from '../../content'
import { useComplaint } from '../../store/complaint'
import { joinPt } from '../../lib/summary'
import { BodyMap, type BodyView } from './BodyMap'
import { ContinueBar } from './ContinueBar'
import { useStepFlow } from './useStepFlow'

/** Regiões que não têm um lugar único no desenho. */
const extraRegionIds = ['skin', 'whole_body']

export function RegionStep() {
  const { step, back, goNext } = useStepFlow(paths.complaintWhere)
  const selected = useComplaint((s) => s.regionIds)
  const toggleRegion = useComplaint((s) => s.toggleRegion)
  const [mode, setMode] = useState<'map' | 'list'>('map')
  const [view, setView] = useState<BodyView>('front')

  const selectedNames = selected.flatMap((id) => regionById.get(id)?.labelPt.toLowerCase() ?? [])

  return (
    <PageLayout
      title="Onde você sente?"
      subtitle="Toque em uma ou mais partes do corpo."
      backTo={back}
      step={step}
    >
      <ToggleGroup
        label="Forma de escolher"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'map', label: 'Desenho' },
          { value: 'list', label: 'Lista' },
        ]}
      />

      {mode === 'map' ? (
        <>
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-line/40 bg-paper p-3">
            <ToggleGroup
              label="Lado do corpo"
              value={view}
              onChange={setView}
              options={[
                { value: 'front', label: 'Frente' },
                { value: 'back', label: 'Costas' },
              ]}
            />
            <BodyMap view={view} selected={selected} onToggle={toggleRegion} />
            <ul className="choice-grid border-t-2 border-surface pt-3">
              {extraRegionIds.map((id) => {
                const region = regionById.get(id)
                if (!region) return null
                return (
                  <li key={id}>
                    <ChoiceButton
                      label={region.labelPt}
                      pictogram={region.pictogram}
                      selected={selected.includes(id)}
                      onClick={() => toggleRegion(id)}
                    />
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      ) : (
        <ul className="choice-grid">
          {regions.map((region) => (
            <li key={region.id}>
              <ChoiceButton
                label={region.labelPt}
                pictogram={region.pictogram}
                selected={selected.includes(region.id)}
                onClick={() => toggleRegion(region.id)}
              />
            </li>
          ))}
        </ul>
      )}

      <p aria-live="polite" className="rounded-2xl bg-primary-soft px-4 py-3 font-bold">
        {selectedNames.length > 0 ? `Marcado: ${joinPt(selectedNames)}.` : 'Nada marcado ainda.'}
      </p>

      <ContinueBar onContinue={goNext} />
    </PageLayout>
  )
}
