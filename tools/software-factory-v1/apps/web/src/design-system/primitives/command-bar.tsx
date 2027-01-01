import { Inbox, PanelLeft, RotateCcw } from 'lucide-react'
import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface CommandBarStatusPill {
  readonly label: string
  readonly tooltip: string
  readonly tone: 'amber' | 'crimson' | 'teal'
}

/** @riviere-role ui-design-system-primitive */
export interface CommandBarProps {
  readonly statusPill?: CommandBarStatusPill | undefined
  readonly agentPill?: CommandBarStatusPill | undefined
  readonly inboxUnreadCount: number
  readonly inboxActive?: boolean | undefined
  readonly onToggleRail: () => void
  readonly onOpenInbox: () => void
  readonly onResetDemoData?: (() => void) | undefined
}

const STATUS_PILL_TONE_CLASSES: Readonly<Record<CommandBarStatusPill['tone'], string>> = {
  amber: 'border-[var(--cad-amber)]/50 bg-[var(--cad-navy-elevated)] text-[#FBBF24]',
  crimson: 'border-[var(--cad-crimson)]/60 bg-[var(--cad-navy-elevated)] text-[#FB7185]',
  teal: 'border-[var(--cad-teal)]/50 bg-[var(--cad-navy-elevated)] text-[var(--cad-navy-teal-ink)]',
}

function StatusPill({ pill }: Readonly<{ pill: CommandBarStatusPill }>): ReactElement {
  return (
    <div
      title={pill.tooltip}
      aria-label={pill.label}
      className={`inline-flex h-[26px] items-center rounded-cad border px-2.5 font-mono text-[10.5px] font-semibold tracking-tight ${STATUS_PILL_TONE_CLASSES[pill.tone]}`}
    >
      {pill.label}
    </div>
  )
}

/** @riviere-role ui-design-system-primitive */
export function CommandBar({
  statusPill,
  agentPill,
  inboxUnreadCount,
  inboxActive = false,
  onToggleRail,
  onOpenInbox,
  onResetDemoData,
}: Readonly<CommandBarProps>): ReactElement {
  const inboxButtonTone = inboxActive
    ? 'border-[var(--cad-blue)] bg-[var(--cad-blue)] text-white'
    : 'border-[var(--cad-navy-border)] bg-[var(--cad-navy-elevated)] text-[var(--cad-navy-fg)] hover:border-[var(--cad-blue)]'

  return (
    <header className="cad-cmd-bar">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleRail}
          aria-label="Toggle navigation rail"
          title="Toggle Navigation"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-cad border border-[var(--cad-navy-border)] bg-[var(--cad-navy-elevated)] text-[var(--cad-navy-fg)] hover:border-[var(--cad-blue)]"
        >
          <PanelLeft size={15} />
        </button>

        {statusPill === undefined ? null : <StatusPill pill={statusPill} />}
        {agentPill === undefined ? null : <StatusPill pill={agentPill} />}
      </div>

      <div className="flex items-center gap-3">
        {onResetDemoData === undefined ? null : (
          <button
            type="button"
            onClick={onResetDemoData}
            title="Reset browser demo data back to initial examples"
            className="inline-flex h-[26px] cursor-pointer items-center gap-1.5 rounded-cad border border-[var(--cad-navy-border)] bg-[var(--cad-navy-elevated)] px-2.5 font-mono text-[10.5px] font-semibold text-[var(--cad-navy-fg)] hover:border-[var(--cad-blue)]"
          >
            <RotateCcw size={12} />
            RESET DEMO DATA
          </button>
        )}

        <button
          type="button"
          onClick={onOpenInbox}
          aria-label={`Inbox (${String(inboxUnreadCount)} items waiting)`}
          title={`Inbox (${String(inboxUnreadCount)} items waiting)`}
          className={`relative grid h-[30px] w-[30px] cursor-pointer place-items-center rounded-cad border ${inboxButtonTone}`}
        >
          <Inbox size={15} />
          {inboxUnreadCount > 0 ? (
            <span className="absolute -top-1.5 -right-1.5 rounded-[4px] border border-[var(--cad-navy)] bg-[var(--cad-crimson)] px-1 font-mono text-[10.5px] leading-tight font-bold text-white">
              {inboxUnreadCount}
            </span>
          ) : null}
        </button>

        <div className="flex items-center gap-2 border-l border-[var(--cad-navy-border)] pl-3">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
            <path
              d="M9.5 8.8l5 2.4M9.5 15.2l5-2.4"
              stroke="var(--cad-navy-muted)"
              strokeWidth="1.5"
            />
          </svg>
          <span className="font-head text-[13.5px] font-bold tracking-tight text-white">
            Living Architecture
          </span>
        </div>
      </div>
    </header>
  )
}
