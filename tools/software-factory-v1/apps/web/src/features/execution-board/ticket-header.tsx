import { TriangleAlert } from 'lucide-react'
import type { ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { GlassPanel } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface TicketHeaderProps {
  readonly title: string
  readonly issueNumber: number
  readonly issueUrl: string | undefined
  readonly epic: { readonly slug: string; readonly title: string } | undefined
  /** How many things need the person, or undefined when nothing does. */
  readonly attention?: number | undefined
}

const LINK_CLASSES = 'text-[var(--cad-blue-ink)] underline underline-offset-2'

function AttentionSignal({ count }: Readonly<{ readonly count: number }>): ReactElement {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold whitespace-nowrap text-[var(--cad-crimson-ink)] uppercase">
      <TriangleAlert size={14} strokeWidth={2.2} aria-hidden="true" />
      {count > 1 ? `Requires attention · ${String(count)}` : 'Requires attention'}
    </span>
  )
}

/** @riviere-role ui-component */
export function TicketHeader({
  title,
  issueNumber,
  issueUrl,
  epic,
  attention,
}: Readonly<TicketHeaderProps>): ReactElement {
  return (
    <GlassPanel>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="font-head text-[22px] font-bold tracking-tight text-[var(--cad-ink)]">
          {title}
        </h1>
        {attention === undefined ? null : <AttentionSignal count={attention} />}
      </div>
      <dl className="mt-1.5 flex flex-wrap gap-x-7 gap-y-1 text-[13px]">
        {epic === undefined ? null : (
          <div className="flex gap-1.5">
            <dt className="text-[var(--cad-ink-2)]">Epic</dt>
            <dd>
              <Link to={`/epics/${encodeURIComponent(epic.slug)}`} className={LINK_CLASSES}>
                {epic.title}
              </Link>
            </dd>
          </div>
        )}
        <div className="flex gap-1.5">
          <dt className="text-[var(--cad-ink-2)]">GitHub issue</dt>
          <dd>
            {issueUrl === undefined ? (
              `#${String(issueNumber)}`
            ) : (
              <a href={issueUrl} target="_blank" rel="noreferrer" className={LINK_CLASSES}>
                #{String(issueNumber)} ↗
              </a>
            )}
          </dd>
        </div>
      </dl>
    </GlassPanel>
  )
}
