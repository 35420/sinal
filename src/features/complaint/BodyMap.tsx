import type { KeyboardEvent, ReactNode } from 'react'
import { regionById } from '../../content'

export type BodyView = 'front' | 'back'

/*
 * Mapa do corpo desenhado para o projeto: silhueta humana simples, neutra,
 * sem detalhes anatômicos. A ordem importa: formas pequenas (olhos, boca)
 * vêm por último para ficarem por cima e receberem o toque.
 */
type Shape = { regionId: string; shapes: ReactNode }

/** Área de toque invisível, maior que o desenho, para regiões pequenas. */
const hitArea = (x: number, y: number, width: number, height: number) => (
  <rect x={x} y={y} width={width} height={height} fill="transparent" stroke="none" />
)

/*
 * Braços e pernas: cada lado é uma região. "Tela esquerda" = lado esquerdo de
 * quem olha. De frente, o lado direito da pessoa fica à esquerda da tela;
 * de costas, fica à direita. Rótulos "Lado direito/esquerdo" no desenho
 * deixam isso claro (ver SideLabels).
 */
const screenLeftArm = (
  <path d="M66 98C50 98 40 108 38 124L30 184L24 232C22 244 27 254 36 254C45 254 49 246 49 238L56 190L62 150Z" />
)
const screenRightArm = (
  <path d="M134 98C150 98 160 108 162 124L170 184L176 232C178 244 173 254 164 254C155 254 151 246 151 238L144 190L138 150Z" />
)
const screenLeftLeg = (
  <path d="M68 236C66 270 68 320 72 376L70 396C69 403 73 408 81 408L95 408C99 408 100 404 98 399L96 378C98 330 100 290 100 266Z" />
)
const screenRightLeg = (
  <path d="M132 236C134 270 132 320 128 376L130 396C131 403 127 408 119 408L105 408C101 408 100 404 102 399L104 378C102 330 100 290 100 266Z" />
)

const limbs = (view: BodyView): Shape[] =>
  view === 'front'
    ? [
        { regionId: 'right_arm', shapes: screenLeftArm },
        { regionId: 'left_arm', shapes: screenRightArm },
        { regionId: 'right_leg', shapes: screenLeftLeg },
        { regionId: 'left_leg', shapes: screenRightLeg },
      ]
    : [
        { regionId: 'left_arm', shapes: screenLeftArm },
        { regionId: 'right_arm', shapes: screenRightArm },
        { regionId: 'left_leg', shapes: screenLeftLeg },
        { regionId: 'right_leg', shapes: screenRightLeg },
      ]
const head: Shape = {
  regionId: 'head',
  shapes: <ellipse cx="100" cy="44" rx="28" ry="34" />,
}
const ears: Shape = {
  regionId: 'ears',
  shapes: (
    <>
      {hitArea(60, 28, 16, 34)}
      {hitArea(124, 28, 16, 34)}
      <path d="M73 34C66 32 63 38 64 46C65 54 69 58 74 56" />
      <path d="M127 34C134 32 137 38 136 46C135 54 131 58 126 56" />
    </>
  ),
}

const front: Shape[] = [
  ...limbs('front'),
  {
    regionId: 'chest',
    shapes: (
      <path d="M64 98C80 90 120 90 136 98C141 118 142 142 140 164L60 164C58 142 59 118 64 98Z" />
    ),
  },
  {
    regionId: 'belly',
    shapes: <path d="M60 164L140 164C139 190 136 214 132 236L68 236C64 214 61 190 60 164Z" />,
  },
  {
    regionId: 'genitals',
    shapes: (
      <path d="M68 236L132 236C130 250 122 260 110 265L100 270L90 265C78 260 70 250 68 236Z" />
    ),
  },
  head,
  ears,
  // Garganta (pescoço) e boca são regiões separadas: tocar em uma não marca a outra.
  // As áreas de toque invisíveis não se sobrepõem (boca: y 50–68; garganta: y 70–98).
  {
    regionId: 'throat',
    shapes: (
      <>
        {hitArea(80, 70, 40, 28)}
        <path d="M87 74L113 74L115 96L85 96Z" />
      </>
    ),
  },
  {
    regionId: 'mouth',
    shapes: (
      <>
        {hitArea(82, 50, 36, 18)}
        <ellipse cx="100" cy="60" rx="10" ry="5" />
      </>
    ),
  },
  {
    regionId: 'eyes',
    shapes: (
      <>
        {hitArea(76, 28, 48, 22)}
        <path d="M80 40C84 34 94 34 98 40C94 46 84 46 80 40Z" />
        <path d="M102 40C106 34 116 34 120 40C116 46 106 46 102 40Z" />
      </>
    ),
  },
]

const back: Shape[] = [
  ...limbs('back'),
  {
    regionId: 'back',
    shapes: (
      <path d="M64 98C80 90 120 90 136 98C142 130 140 200 132 236L68 236C60 200 58 130 64 98Z" />
    ),
  },
  head,
  ears,
]

/** Partes só decorativas (sem toque): pescoço e quadril nas costas, cabelo. */
function Decoration({ view }: { view: BodyView }) {
  return (
    <g fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth={2} aria-hidden="true">
      {view === 'back' && (
        <>
          <path d="M88 77L112 77L114 96L86 96Z" />
          <path d="M68 236L132 236C130 252 120 264 100 268C80 264 70 252 68 236Z" />
        </>
      )}
    </g>
  )
}

function HairLine({ view }: { view: BodyView }) {
  return (
    <path
      d={
        view === 'front'
          ? 'M73 36C74 16 88 8 100 8C112 8 126 16 127 36C120 24 110 20 100 20C90 20 80 24 73 36Z'
          : 'M72 54C69 20 86 10 100 10C114 10 131 20 128 54C120 49 110 48 100 48C90 48 80 49 72 54Z'
      }
      fill="var(--color-ink)"
      fillOpacity={0.15}
      stroke="none"
      pointerEvents="none"
      aria-hidden="true"
    />
  )
}

/** Escreve, ao lado de cada perna, de que lado da pessoa ela é. */
function SideLabels({ view }: { view: BodyView }) {
  const [screenLeft, screenRight] =
    view === 'front' ? ['direito', 'esquerdo'] : ['esquerdo', 'direito']
  return (
    <g
      fill="var(--color-ink)"
      fontSize={13}
      fontWeight={700}
      textAnchor="middle"
      aria-hidden="true"
    >
      <text x={33} y={290}>
        Lado
      </text>
      <text x={33} y={306}>
        {screenLeft}
      </text>
      <text x={167} y={290}>
        Lado
      </text>
      <text x={167} y={306}>
        {screenRight}
      </text>
    </g>
  )
}

type BodyMapProps = {
  view: BodyView
  selected: string[]
  onToggle: (regionId: string) => void
}

export function BodyMap({ view, selected, onToggle }: BodyMapProps) {
  const shapes = view === 'front' ? front : back
  const onKeyDown = (event: KeyboardEvent, regionId: string) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      onToggle(regionId)
    }
  }

  return (
    <svg
      viewBox="0 0 200 414"
      role="group"
      aria-label={view === 'front' ? 'Corpo de frente' : 'Corpo de costas'}
      className="mx-auto block h-[min(52vh,460px)] w-auto"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {shapes.map(({ regionId, shapes: drawing }) => {
        const isSelected = selected.includes(regionId)
        return (
          <g
            key={regionId}
            role="checkbox"
            aria-checked={isSelected}
            aria-label={regionById.get(regionId)?.labelPt ?? regionId}
            tabIndex={0}
            data-region={regionId}
            onClick={() => onToggle(regionId)}
            onKeyDown={(event) => onKeyDown(event, regionId)}
            className="body-region"
            fill={isSelected ? 'var(--color-primary)' : 'var(--color-surface)'}
            stroke="var(--color-ink)"
            strokeWidth={isSelected ? 4 : 2}
          >
            {drawing}
          </g>
        )
      })}
      <Decoration view={view} />
      <HairLine view={view} />
      <SideLabels view={view} />
    </svg>
  )
}
