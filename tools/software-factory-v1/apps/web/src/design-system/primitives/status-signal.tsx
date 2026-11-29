import type { ReactElement } from 'react'
import type { SignalTone } from '../tokens/living-cad-tokens'

/** @riviere-role ui-design-system-primitive */
export interface StatusSignalProps {
  readonly tone?: SignalTone | undefined
  readonly label: string
}

const TONE_CLASSES: Readonly<Record<SignalTone, string>> = {
  neutral: 'text-[var(--cad-ink-2)]',
  cobalt: 'text-[var(--cad-blue)]',
  teal: 'text-[var(--cad-teal)]',
  amber: 'text-[var(--cad-amber)]',
  crimson: 'text-[var(--cad-crimson)]',
}

/** @riviere-role ui-design-system-primitive */
export function StatusSignal({
  tone = 'neutral',
  label,
}: Readonly<StatusSignalProps>): ReactElement {
  return (
    <span
      className={`font-[var(--cad-font-mono)] text-[10.5px] font-semibold tracking-tight whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  )
}
