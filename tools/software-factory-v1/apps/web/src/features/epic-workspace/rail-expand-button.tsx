import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactElement } from 'react'

/** @riviere-role ui-component */
export interface RailExpandButtonProps {
  readonly ariaLabel: string
  readonly title: string
  readonly direction: 'left' | 'right'
  readonly onClick: () => void
}

/** @riviere-role ui-component */
export function RailExpandButton({
  ariaLabel,
  title,
  direction,
  onClick,
}: Readonly<RailExpandButtonProps>): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      title={title}
      className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
    >
      {direction === 'right' ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
    </button>
  )
}
