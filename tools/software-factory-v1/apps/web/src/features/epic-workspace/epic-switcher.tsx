import type { EpicSnapshot } from '@software-factory/planning-published-language'
import { ChevronDown } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface EpicSwitcherItem {
  readonly slug: string
  readonly code: string
  readonly title: string
}

/** @riviere-role ui-component */
export interface EpicSwitcherProps {
  readonly epic: EpicSnapshot
  readonly epics: readonly EpicSwitcherItem[]
  readonly onSwitchEpic: (slug: string) => void
}

/** @riviere-role ui-component */
export function EpicSwitcher({
  epic,
  epics,
  onSwitchEpic,
}: Readonly<EpicSwitcherProps>): ReactElement | null {
  const [menuOpen, setMenuOpen] = useState(false)
  const otherEpics = epics.filter((item) => item.slug !== epic.slug)

  useEffect(() => {
    if (!menuOpen) {
      return
    }
    function handlePointerDown(): void {
      setMenuOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  if (otherEpics.length === 0) {
    return null
  }
  return (
    <div
      className="relative"
      onPointerDown={(event) => {
        event.stopPropagation()
      }}
    >
      <Button
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => {
          setMenuOpen(!menuOpen)
        }}
      >
        Switch epic
        <ChevronDown size={16} aria-hidden="true" />
      </Button>

      {menuOpen ? (
        <ul
          role="menu"
          aria-label="Other epics"
          className="absolute top-full right-0 z-20 m-0 mt-1.5 max-h-[60vh] w-[340px] list-none overflow-y-auto rounded-cad border border-[var(--cad-line)] bg-white p-1.5 shadow-[var(--cad-shadow-raised)]"
        >
          {otherEpics.map((item) => (
            <li key={item.slug} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  onSwitchEpic(item.slug)
                }}
                className="block w-full cursor-pointer rounded-cad px-3 py-2 text-left text-body font-medium text-[var(--cad-ink)] hover:bg-[var(--cad-neutral-tint)]"
              >
                {item.title}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
