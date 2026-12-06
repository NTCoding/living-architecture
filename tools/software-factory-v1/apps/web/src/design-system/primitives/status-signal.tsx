import type { ReactElement } from 'react'
import type { SignalTone } from '../tokens/living-cad-tokens'

/** @riviere-role ui-design-system-primitive */
export interface StatusSignalProps {
  readonly tone?: SignalTone | undefined
  readonly label: string
}

const TONE_CLASSES: Readonly<Record<SignalTone, string>> = {
  neutral: 'text-[var(--cad-ink-2)]',
  cobalt: 'text-[var(--cad-blue-ink)]',
  teal: 'text-[var(--cad-teal-ink)]',
  amber: 'text-[var(--cad-amber-ink)]',
  crimson: 'text-[var(--cad-crimson-ink)]',
}

/** @riviere-role ui-design-system-primitive */
export function StatusSignal({
  tone = 'neutral',
  label,
}: Readonly<StatusSignalProps>): ReactElement {
  return (
    <span
      className={`font-mono text-[10.5px] font-semibold tracking-tight whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  )
}
