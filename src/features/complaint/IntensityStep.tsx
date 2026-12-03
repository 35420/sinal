import { paths } from '../../app/routes'
import { PageLayout } from '../../components/PageLayout'
import { useComplaint } from '../../store/complaint'
import { Face } from './Face'
import { faceLevel, intensityColors } from './intensity'
import { useStepFlow } from './useStepFlow'

const values = Array.from({ length: 11 }, (_, i) => i)

export function IntensityStep() {
  const { step, back, goNext } = useStepFlow(paths.complaintIntensity)
  const intensity = useComplaint((s) => s.intensity)
  const setIntensity = useComplaint((s) => s.setIntensity)

  const choose = (value: number) => {
    setIntensity(value)
    goNext()
  }

  return (
    <PageLayout title="Quanto incomoda?" backTo={back} step={step}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-line/40 bg-paper p-3">
        <span className="flex items-center gap-2">
          <span className="text-[2rem]">
            <Face level={0} />
          </span>
          0 = não incomoda
        </span>
        <span className="ml-auto flex items-center gap-2 text-right">
          10 = o pior
          <span className="text-[2rem]">
            <Face level={4} />
          </span>
        </span>
      </div>

      <ul className="number-grid">
        {values.map((value) => {
          const level = faceLevel(value)
          const selected = intensity === value
          return (
            <li key={value}>
              <button
                type="button"
                aria-label={`${value} de 10`}
                aria-pressed={selected}
                onClick={() => choose(value)}
                style={{ backgroundColor: intensityColors[level] }}
                className={[
                  'flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-line text-ink',
                  'cursor-pointer touch-manipulation active:brightness-90',
                  selected ? 'ring-4 ring-ink ring-inset' : '',
                ].join(' ')}
              >
                <span className="text-[2rem]">
                  <Face level={level} />
                </span>
                <span className="text-title leading-none font-bold">{value}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </PageLayout>
  )
}
