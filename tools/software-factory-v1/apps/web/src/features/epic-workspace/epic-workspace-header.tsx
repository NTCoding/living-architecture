import type { EpicSnapshot } from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { StatusSignal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface EpicSwitcherItem {
  readonly slug: string
  readonly code: string
  readonly title: string
}

/** @riviere-role ui-component */
export interface EpicWorkspaceHeaderProps {
  readonly epic: EpicSnapshot
  readonly epics: readonly EpicSwitcherItem[]
  readonly onSwitchEpic: (slug: string) => void
}

/** @riviere-role ui-component */
export function EpicWorkspaceHeader({
  epic,
  epics,
  onSwitchEpic,
}: Readonly<EpicWorkspaceHeaderProps>): ReactElement {
  const switcherItems = epics.some((item) => item.slug === epic.slug)
    ? epics
    : [{ slug: epic.slug, code: epic.code, title: epic.title }, ...epics]

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-navy)]">
            {epic.code}
          </span>
          <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            {epic.title}
          </h1>
        </div>
        <select
          aria-label="Switch epic"
          value={epic.slug}
          onChange={(event) => {
            onSwitchEpic(event.target.value)
          }}
          className="mt-1.5 h-[28px] max-w-[260px] cursor-pointer rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 font-mono text-[11px] text-[var(--cad-ink-2)] outline-none focus:border-[var(--cad-blue)]"
        >
          {switcherItems.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.code} · {item.title}
            </option>
          ))}
        </select>
      </div>

      {epic.archiveState === 'shipped' ? (
        <StatusSignal label="SHIPPED" tone="teal" />
      ) : null}
    </div>
  )
}
