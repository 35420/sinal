/**
 * Cinco rostos desenhados para este projeto (não copiam escalas protegidas).
 * Nível 0 = tranquilo … 4 = muito incomodado. Sempre acompanham o número.
 */
const mouths = [
  'M8 14.5q4 4 8 0', // sorriso
  'M8 15.5q4 2 8 0', // sorriso leve
  'M8 16h8', // neutro
  'M8 17q4-2 8 0', // desconforto
  'M8 18q4-4.5 8 0', // muito desconforto
]

export function Face({ level }: { level: number }) {
  const mouth = mouths[level] ?? mouths[2]
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="8.5" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="10" r="1" fill="currentColor" stroke="none" />
      {level >= 3 && <path d="M6.5 7.5l3 1M17.5 7.5l-3 1" />}
      <path d={mouth} />
    </svg>
  )
}
