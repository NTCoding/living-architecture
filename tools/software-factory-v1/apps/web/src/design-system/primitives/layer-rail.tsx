import { ChevronLeft } from 'lucide-react'
import { Fragment, type ReactElement, type ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface LayerRailNavItem {
  readonly id: string
  readonly label: string
  readonly icon?: ReactNode | undefined
  readonly count?: number | undefined
  readonly active?: boolean | undefined
  readonly disabled?: boolean | undefined
  readonly onSelect?: (() => void) | undefined
}

/** @riviere-role ui-design-system-primitive */
export interface LayerRailProps {
  readonly collapsed: boolean
  readonly onCollapse: () => void
  readonly workItems: readonly LayerRailNavItem[]
  readonly futureItems: readonly LayerRailNavItem[]
  readonly footerText: string
}

/** @riviere-role ui-design-system-primitive */
export function LayerRail({
  collapsed,
  onCollapse,
  workItems,
  futureItems,
  footerText,
}: Readonly<LayerRailProps>): ReactElement {
  if (collapsed) {
    return <Fragment />
  }
  return (
    <aside
      aria-label="Primary work layers"
      className="cad-glass-panel flex w-[204px] shrink-0 flex-col overflow-hidden"
    >
      <div className="flex h-9 items-center justify-between border-b border-[var(--cad-line-soft)] pr-2 pl-3 font-[var(--cad-font-mono)] text-[10px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
        <span>Work Layers</span>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Collapse navigation rail"
          title="Collapse"
          className="grid h-[22px] w-[22px] cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue)]"
        >
          <ChevronLeft size={13} />
        </button>
      </div>

      <nav className="flex-1 p-2">
        {workItems.map((item) => {
          const activeClasses =
            item.active === true
              ? 'bg-white font-bold text-[var(--cad-blue)] shadow-xs ring-1 ring-[var(--cad-blue)]/25'
              : 'text-[var(--cad-ink-2)] hover:bg-[var(--cad-glass-hi)] hover:text-[var(--cad-ink)] font-medium'
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onSelect}
              aria-current={item.active === true ? 'page' : undefined}
              className={`mb-0.5 flex w-full cursor-pointer items-center justify-between rounded-cad px-2.5 py-1.5 text-left text-[12.5px] whitespace-nowrap ${activeClasses}`}
            >
              <span className="flex items-center gap-2">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.count === undefined ? null : (
                <span className="font-[var(--cad-font-mono)] text-[10.5px] text-[var(--cad-ink-3)]">
                  {item.count}
                </span>
              )}
            </button>
          )
        })}

        <div className="px-2 pt-3 pb-1 font-[var(--cad-font-mono)] text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Factory Blueprint
        </div>
        {futureItems.map((item) => (
          <div
            key={item.id}
            aria-disabled="true"
            className="mb-0.5 flex items-center justify-between rounded-cad px-2.5 py-1.5 text-[12.5px] font-normal whitespace-nowrap text-[var(--cad-ink-3)]"
          >
            <span>{item.label}</span>
            <span className="font-[var(--cad-font-mono)] text-[9px]">SOON</span>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--cad-line-soft)] px-3 py-2 font-[var(--cad-font-mono)] text-[9.5px] leading-relaxed whitespace-pre-line text-[var(--cad-ink-3)]">
        {footerText}
      </div>
    </aside>
  )
}
