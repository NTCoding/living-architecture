import { TriangleAlert } from 'lucide-react'
import type { ReactElement } from 'react'
import type { SignalTone } from '../tokens/living-cad-tokens'

/** @riviere-role ui-design-system-primitive */
export interface StatusSignalProps {
  readonly tone?: SignalTone | undefined
  readonly label: string
  /** Draws a warning sign in front of the label. */
  readonly needsAttention?: boolean | undefined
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
  needsAttention = false,
}: Readonly<StatusSignalProps>): ReactElement {
  const textClasses = `font-mono text-[10.5px] font-semibold tracking-tight whitespace-nowrap ${TONE_CLASSES[tone]}`
  if (!needsAttention) {
    return <span className={textClasses}>{label}</span>
  }
  return (
    <span className={`inline-flex items-baseline gap-1 ${textClasses}`}>
      <TriangleAlert size={12} strokeWidth={2.4} aria-hidden="true" className="self-center" />
      {label}
    </span>
  )
}
