type ToggleGroupProps<T extends string> = {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

/**
 * Controle segmentado: só uma opção ativa (fundo escuro, texto branco e
 * estado "pressionado" para o leitor de tela).
 */
export function ToggleGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: ToggleGroupProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-1 rounded-2xl border-2 border-line bg-paper p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={[
            'min-h-12 min-w-0 flex-auto rounded-xl px-1 font-bold break-words hyphens-auto',
            value === option.value ? 'bg-ink text-paper' : 'bg-paper text-ink underline-offset-4',
          ].join(' ')}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
