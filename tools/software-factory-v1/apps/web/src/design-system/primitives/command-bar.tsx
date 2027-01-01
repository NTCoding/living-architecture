import { Inbox, PanelLeft, RotateCcw } from 'lucide-react'
import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface CommandBarStatus {
  readonly label: string
  readonly tooltip: string
  readonly tone: 'amber' | 'crimson' | 'teal'
}

/** @riviere-role ui-design-system-primitive */
export interface CommandBarProps {
  /** What is special about the factory, such as test data. Most factories have nothing to say. */
  readonly factoryStatus?: CommandBarStatus | undefined
  readonly agentStatus?: CommandBarStatus | undefined
  readonly inboxCount: number
  readonly inboxActive?: boolean | undefined
  readonly onToggleMenu: () => void
  readonly onOpenInbox: () => void
  readonly onResetDemoData?: (() => void) | undefined
}

const DOT_CLASSES: Readonly<Record<CommandBarStatus['tone'], string>> = {
  amber: 'bg-[var(--cad-navy-amber-ink)]',
  crimson: 'bg-[var(--cad-crimson)]',
  teal: 'bg-[var(--cad-navy-teal-ink)]',
}

const BAR_BUTTON_CLASSES =
  'inline-flex h-9 cursor-pointer items-center gap-2 rounded-cad border px-3 text-body font-medium'

const QUIET_BUTTON_CLASSES =
  'border-[var(--cad-navy-border)] bg-[var(--cad-navy-elevated)] text-white hover:border-[var(--cad-navy-blue-ink)]'

function BarStatus({ status }: Readonly<{ readonly status: CommandBarStatus }>): ReactElement {
  return (
    <span
      title={status.tooltip}
      className="inline-flex items-center gap-2 text-body whitespace-nowrap text-[var(--cad-navy-fg)]"
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${DOT_CLASSES[status.tone]}`} />
      {status.label}
    </span>
  )
}

function Logo(): ReactElement {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="1.5"
          y="1.5"
          width="21"
          height="21"
          rx="3"
          stroke="var(--cad-navy-muted)"
          strokeWidth="1.6"
        />
        <circle cx="7.5" cy="8" r="2" fill="#FFFFFF" />
        <circle cx="16.5" cy="12" r="2.2" fill="var(--cad-cyan)" />
        <circle cx="7.5" cy="16" r="2" fill="#FFFFFF" />
        <path d="M9.5 8.8l5 2.4M9.5 15.2l5-2.4" stroke="var(--cad-navy-muted)" strokeWidth="1.5" />
      </svg>
      <span className="font-head text-heading font-bold tracking-tight text-white">
        Software Factory
      </span>
    </span>
  )
}

/** @riviere-role ui-design-system-primitive */
export function CommandBar({
  factoryStatus,
  agentStatus,
  inboxCount,
  inboxActive = false,
  onToggleMenu,
  onOpenInbox,
  onResetDemoData,
}: Readonly<CommandBarProps>): ReactElement {
  const inboxClasses = inboxActive
    ? 'border-white bg-white text-[var(--cad-navy)]'
    : QUIET_BUTTON_CLASSES

  return (
    <header className="cad-cmd-bar">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMenu}
          aria-label="Show or hide the menu"
          title="Show or hide the menu"
          className="grid h-9 w-9 cursor-pointer place-items-center rounded-cad text-[var(--cad-navy-fg)] hover:bg-[var(--cad-navy-elevated)] hover:text-white"
        >
          <PanelLeft size={18} aria-hidden="true" />
        </button>
        <Logo />
      </div>

      <div className="flex items-center gap-5">
        {factoryStatus === undefined ? null : <BarStatus status={factoryStatus} />}
        {agentStatus === undefined ? null : <BarStatus status={agentStatus} />}
        {onResetDemoData === undefined ? null : (
          <button
            type="button"
            onClick={onResetDemoData}
            title="Put the examples back the way they were"
            className={`${BAR_BUTTON_CLASSES} ${QUIET_BUTTON_CLASSES}`}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Reset the examples
          </button>
        )}
        <button
          type="button"
          onClick={onOpenInbox}
          aria-label={`Inbox (${String(inboxCount)} items waiting)`}
          aria-current={inboxActive ? 'page' : undefined}
          className={`${BAR_BUTTON_CLASSES} ${inboxClasses}`}
        >
          <Inbox size={16} aria-hidden="true" />
          Inbox
          {inboxCount > 0 ? (
            <span className="min-w-6 rounded-full bg-[var(--cad-crimson-ink)] px-1.5 text-center text-small font-semibold text-white tabular-nums">
              {inboxCount}
            </span>
          ) : null}
        </button>
      </div>
    </header>
  )
}
