import type { ReactElement } from 'react'
import type { SignalTone } from '../tokens/living-cad-tokens'

/** @riviere-role ui-design-system-primitive */
export interface StatusSignalProps {
  readonly tone?: SignalTone | undefined
  readonly label: string
}

const TONE_CLASSES: Readonly<Record<SignalTone, string>> = {
  neutral: 'bg-[var(--cad-neutral-tint)] text-[var(--cad-ink-2)]',
  cobalt: 'bg-[var(--cad-blue-tint)] text-[var(--cad-blue-ink)]',
  teal: 'bg-[var(--cad-teal-tint)] text-[var(--cad-teal-ink)]',
  amber: 'bg-[var(--cad-amber-tint)] text-[var(--cad-amber-ink-deep)]',
  crimson: 'bg-[var(--cad-crimson-tint)] text-[var(--cad-crimson-ink)]',
}

/** @riviere-role ui-design-system-primitive */
export function StatusSignal({
  tone = 'neutral',
  label,
}: Readonly<StatusSignalProps>): ReactElement {
  return (
    <span
      data-tone={tone}
      className={`inline-flex h-6 shrink-0 items-center rounded-cad px-2 text-small font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  )
}
