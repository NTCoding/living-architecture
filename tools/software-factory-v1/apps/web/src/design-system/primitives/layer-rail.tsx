import { Fragment, type ReactElement, type ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface LayerRailDisabledNavItem {
  readonly id: string
  readonly label: string
  readonly icon?: ReactNode | undefined
  readonly disabled: true
  readonly disabledNote: string
}

/** @riviere-role ui-design-system-primitive */
export type LayerRailNavItem =
  | {
      readonly id: string
      readonly label: string
      readonly icon?: ReactNode | undefined
      readonly count?: number | undefined
      readonly active?: boolean | undefined
      readonly disabled?: false | undefined
      readonly onSelect?: (() => void) | undefined
    }
  | LayerRailDisabledNavItem

/** @riviere-role ui-design-system-primitive */
export interface LayerRailProps {
  readonly collapsed: boolean
  readonly workItems: readonly LayerRailNavItem[]
  readonly futureItems: readonly LayerRailDisabledNavItem[]
}

function DisabledRailRow({ item }: Readonly<{ item: LayerRailDisabledNavItem }>): ReactElement {
  return (
    <div
      aria-disabled="true"
      className="mb-0.5 flex items-center justify-between rounded-cad px-2.5 py-1.5 text-[12.5px] font-normal whitespace-nowrap text-[var(--cad-ink-2)]"
    >
      <span className="flex items-center gap-2">
        {item.icon}
        <span>{item.label}</span>
      </span>
      <span className="font-mono text-[10.5px]">{item.disabledNote}</span>
    </div>
  )
}

/** @riviere-role ui-design-system-primitive */
export function LayerRail({
  collapsed,
  workItems,
  futureItems,
}: Readonly<LayerRailProps>): ReactElement {
  if (collapsed) {
    return <Fragment />
  }
  return (
    <aside
      aria-label="Primary work layers"
      className="cad-glass-panel flex w-[204px] shrink-0 flex-col overflow-hidden"
    >
      <div className="flex h-9 items-center border-b border-[var(--cad-line-soft)] px-3 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
        <span>Work Layers</span>
      </div>

      <nav className="flex-1 p-2">
        {workItems.map((item) => {
          if (item.disabled === true) {
            return <DisabledRailRow key={item.id} item={item} />
          }
          const activeClasses =
            item.active === true
              ? 'bg-white font-bold text-[var(--cad-blue-ink)] shadow-xs ring-1 ring-[var(--cad-blue)]/25'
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
                <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                  {item.count}
                </span>
              )}
            </button>
          )
        })}

        <div className="px-2 pt-3 pb-1 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          Factory Blueprint
        </div>
        {futureItems.map((item) => (
          <DisabledRailRow key={item.id} item={item} />
        ))}
      </nav>
    </aside>
  )
}
