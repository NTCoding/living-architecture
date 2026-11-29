import { AlertTriangle } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface ErrorNoticeProps {
  readonly title: string
  readonly message: string
  readonly severity?: 'warning' | 'error' | undefined
  readonly action?: ReactNode | undefined
}

/** @riviere-role ui-design-system-primitive */
export function ErrorNotice({
  title,
  message,
  severity = 'error',
  action,
}: Readonly<ErrorNoticeProps>): ReactElement {
  const toneBorder =
    severity === 'warning'
      ? 'border-[var(--cad-amber)] text-[var(--cad-amber)]'
      : 'border-[var(--cad-crimson)] text-[var(--cad-crimson)]'
  return (
    <div
      role="alert"
      className={`mb-3 flex items-center justify-between gap-3 rounded-cad border bg-[var(--cad-glass-hi)] px-3.5 py-2.5 ${toneBorder}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <div>
          <div className="font-[var(--cad-font-mono)] text-[11px] font-semibold uppercase">
            {title}
          </div>
          <div className="text-[12.5px] text-[var(--cad-ink)]">{message}</div>
        </div>
      </div>
      {action}
    </div>
  )
}
