import { AlertTriangle } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface ErrorNoticeProps {
  readonly title: string
  readonly message: string
  readonly severity?: 'warning' | 'error' | undefined
  readonly action?: ReactNode | undefined
}

const SEVERITY_CLASSES = {
  warning: {
    surface: 'border-[var(--cad-amber)]/40 bg-[var(--cad-amber-tint)]',
    icon: 'text-[var(--cad-amber-ink)]',
  },
  error: {
    surface: 'border-[var(--cad-crimson)]/40 bg-[var(--cad-crimson-tint)]',
    icon: 'text-[var(--cad-crimson-ink)]',
  },
} as const

/** @riviere-role ui-design-system-primitive */
export function ErrorNotice({
  title,
  message,
  severity = 'error',
  action,
}: Readonly<ErrorNoticeProps>): ReactElement {
  const classes = SEVERITY_CLASSES[severity]
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-cad border px-4 py-3 ${classes.surface}`}
    >
      <div className="flex min-w-0 flex-1 basis-80 items-start gap-3">
        <AlertTriangle size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${classes.icon}`} />
        <div className="min-w-0 text-body text-[var(--cad-ink)]">
          <p className="font-semibold">{title}</p>
          <p className="max-w-[95ch] break-words">{message}</p>
        </div>
      </div>
      {action}
    </div>
  )
}
