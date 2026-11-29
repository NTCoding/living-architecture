import { Inbox, PanelLeft, RotateCcw } from 'lucide-react'
import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface CommandBarProps {
  readonly runtimeMode: 'local' | 'bff'
  readonly activeRunCount: number
  readonly anomalyText?: string | undefined
  readonly inboxUnreadCount: number
  readonly inboxActive?: boolean | undefined
  readonly onToggleRail: () => void
  readonly onOpenInbox: () => void
  readonly onResetDemoData?: (() => void) | undefined
}

/** @riviere-role ui-design-system-primitive */
export function CommandBar({
  runtimeMode,
  activeRunCount,
  anomalyText,
  inboxUnreadCount,
  inboxActive = false,
  onToggleRail,
  onOpenInbox,
  onResetDemoData,
}: Readonly<CommandBarProps>): ReactElement {
  const runtimeBadge = runtimeMode === 'local' ? 'LIVE · LOCAL' : 'LIVE · BFF'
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

        <div className="inline-flex h-[26px] items-center gap-2 rounded-cad border border-[var(--cad-navy-border)] bg-[var(--cad-navy-elevated)] px-2.5 font-[var(--cad-font-mono)] text-[10.5px] text-[var(--cad-navy-muted)]">
          <span className="font-semibold text-[var(--cad-teal)]">{runtimeBadge}</span>
          <span>·</span>
          <span>MASTRA-V3</span>
          <span>·</span>
          <span>{`${String(activeRunCount)} ACTIVE RUNS`}</span>
          {anomalyText === undefined ? null : (
            <>
              <span>·</span>
              <span className="font-semibold text-[var(--cad-crimson)]">{anomalyText}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {runtimeMode === 'local' && onResetDemoData !== undefined ? (
          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex h-[26px] cursor-pointer items-center gap-1.5 rounded-cad border border-[var(--cad-navy-border)] bg-[var(--cad-navy-elevated)] px-2.5 font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-navy-fg)] hover:border-[var(--cad-blue)]"
          >
            <RotateCcw size={12} />
            RESET DEMO DATA
          </button>
        ) : null}

        <button
          type="button"
          onClick={onOpenInbox}
          aria-label={`Inbox (${String(inboxUnreadCount)} items waiting)`}
          title={`Inbox (${String(inboxUnreadCount)} items waiting)`}
          className={`relative grid h-[30px] w-[30px] cursor-pointer place-items-center rounded-cad border ${inboxButtonTone}`}
        >
          <Inbox size={15} />
          {inboxUnreadCount > 0 ? (
            <span className="absolute -top-1.5 -right-1.5 rounded-[4px] border border-[var(--cad-navy)] bg-[var(--cad-crimson)] px-1 font-[var(--cad-font-mono)] text-[9.5px] leading-tight font-bold text-white">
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
          <span className="font-[var(--cad-font-head)] text-[13.5px] font-bold tracking-tight text-white">
            Living Architecture
          </span>
        </div>
      </div>
    </header>
  )
}
