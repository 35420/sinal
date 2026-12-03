/**
 * Fundo liso atrás dos botões (ou da barra de gestos) do Android. O app ocupa a tela
 * inteira: sem isto, os botões do celular ficavam em cima dos botões do app ao rolar.
 * Sem barra do sistema, a altura é zero.
 */
export function NavBarBackdrop({ className = 'bg-surface' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-x-0 bottom-0 z-[5] h-(--safe-bottom) ${className}`}
    />
  )
}
