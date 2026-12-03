import { useState, type ReactNode } from 'react'
import { ImageIcon } from './icons'

type PictogramProps = {
  /** Caminho em public/pictograms. Se faltar ou falhar, mostra o marcador local. */
  src?: string
  /** Ícone provisório usado no marcador. */
  fallback?: ReactNode
  size?: number
  className?: string
}

/**
 * Pictograma decorativo (alt vazio): o texto ao lado sempre diz o que é.
 * Enquanto o arquivo do ARASAAC não existir, mostra um marcador discreto
 * (quadrado claro com ícone), que herda a cor do texto do botão.
 */
export function Pictogram({ src, fallback, size = 64, className = '' }: PictogramProps) {
  const [failed, setFailed] = useState(false)
  const box = { width: size, height: size }

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-xl bg-paper object-contain p-1 ${className}`}
        style={box}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      data-placeholder="pictogram"
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-current/10 ${className}`}
      style={{ ...box, fontSize: size * 0.5 }}
    >
      {fallback ?? <ImageIcon className="opacity-70" />}
    </span>
  )
}
