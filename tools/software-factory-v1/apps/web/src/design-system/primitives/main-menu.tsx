import { Fragment, type ReactElement, type ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface MainMenuItem {
  readonly id: string
  readonly label: string
  readonly icon: ReactNode
  readonly active: boolean
  readonly onSelect: () => void
}

/** @riviere-role ui-design-system-primitive */
export interface MainMenuProps {
  readonly collapsed: boolean
  readonly items: readonly MainMenuItem[]
  /** The epic that the person had open last, so they get back to it from any page. */
  readonly lastOpenedEpic?: MainMenuItem | undefined
}

function MenuRow({ item }: Readonly<{ readonly item: MainMenuItem }>): ReactElement {
  const activeClasses = item.active
    ? 'bg-[var(--cad-blue-tint)] font-semibold text-[var(--cad-blue-ink)]'
    : 'font-medium text-[var(--cad-ink)] hover:bg-[var(--cad-neutral-tint)]'
  return (
    <button
      type="button"
      onClick={item.onSelect}
      aria-current={item.active ? 'page' : undefined}
      className={`flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-cad px-3 py-2 text-left text-body ${activeClasses}`}
    >
      <span aria-hidden="true" className="shrink-0">
        {item.icon}
      </span>
      <span className="min-w-0 flex-1">{item.label}</span>
    </button>
  )
}

/** @riviere-role ui-design-system-primitive */
export function MainMenu({
  collapsed,
  items,
  lastOpenedEpic,
}: Readonly<MainMenuProps>): ReactElement {
  if (collapsed) {
    return <Fragment />
  }
  return (
    <nav
      aria-label="Main menu"
      className="flex w-[216px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-[var(--cad-line)] bg-white p-3"
    >
      {items.map((item) => (
        <MenuRow key={item.id} item={item} />
      ))}
      {lastOpenedEpic === undefined ? null : (
        <div className="mt-3 border-t border-[var(--cad-line)] pt-3">
          <h2 className="px-3 pb-1 text-small font-medium text-[var(--cad-ink-2)]">
            {lastOpenedEpic.active ? 'Open epic' : 'Last opened epic'}
          </h2>
          <MenuRow item={lastOpenedEpic} />
        </div>
      )}
    </nav>
  )
}
