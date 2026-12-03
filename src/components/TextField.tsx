import { useId, type ReactNode } from 'react'

type TextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: ReactNode
  error?: string
  multiline?: boolean
  inputMode?: 'text' | 'numeric' | 'tel'
  optional?: boolean
}

/**
 * Campo de texto com rótulo sempre visível, dica e erro ligados ao campo
 * (aria-describedby), para o leitor de tela ler tudo junto.
 * autoComplete desligado: o navegador não deve guardar dados de saúde.
 */
export function TextField({
  label,
  value,
  onChange,
  hint,
  error,
  multiline = false,
  inputMode = 'text',
  optional = false,
}: TextFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ')
  const common = {
    id,
    value,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    autoComplete: 'off',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
    className: [
      'w-full rounded-xl border-2 bg-paper px-3 py-2 text-xl',
      error ? 'border-urgent' : 'border-line',
    ].join(' '),
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-bold">
        {label}
        {optional && <span className="font-normal text-muted"> (opcional)</span>}
      </label>
      {hint && (
        <p id={hintId} className="text-muted">
          {hint}
        </p>
      )}
      {multiline ? (
        <textarea {...common} rows={2} className={`${common.className} min-h-20 resize-y`} />
      ) : (
        <input
          {...common}
          type="text"
          inputMode={inputMode}
          className={`${common.className} min-h-12`}
        />
      )}
      {error && (
        <p id={errorId} className="flex items-center gap-2 font-bold text-urgent">
          <span aria-hidden="true">⚠</span>
          {error}
        </p>
      )}
    </div>
  )
}
