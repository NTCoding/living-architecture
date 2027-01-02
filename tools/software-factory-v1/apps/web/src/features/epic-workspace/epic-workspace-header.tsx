import type { EpicSnapshot } from '@software-factory/planning-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { GlassPanel, StatusSignal } from '../../design-system/primitives'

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

/**
 * The badge is the epic selector: it is the one control on the header, and it carries the caret
 * that tells the reader the code opens a list. The blur of a glass panel keeps everything in the
 * panel on one layer, so the whole header lies above the page for the list to do so.
 * @riviere-role ui-component
 */
export function EpicWorkspaceHeader({
  epic,
  epics,
  onSwitchEpic,
}: Readonly<EpicWorkspaceHeaderProps>): ReactElement {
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

  return (
    <div className="relative z-20">
      <GlassPanel padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* A pointer that starts on the badge or the menu is not the reader moving on. */}
            <div
              className="relative"
              onPointerDown={(event) => {
                event.stopPropagation()
              }}
            >
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                disabled={otherEpics.length === 0}
                title="Switch epic"
                onClick={() => {
                  setMenuOpen(!menuOpen)
                }}
                className="flex cursor-pointer items-center gap-1 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-navy)] hover:border-[var(--cad-blue)] disabled:cursor-default"
              >
                {epic.code}
                <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
                  ▾
                </span>
              </button>

              {menuOpen ? (
                <ul
                  role="menu"
                  aria-label="Other epics"
                  className="absolute top-full left-0 z-20 m-0 mt-1 w-max min-w-[260px] max-w-[420px] list-none rounded-cad border border-[var(--cad-line)] bg-white p-1 shadow-lg"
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
                        className="flex w-full cursor-pointer items-baseline gap-2 overflow-hidden rounded-cad px-2 py-1 text-left text-[12px] text-[var(--cad-ink)] hover:bg-[var(--cad-blue)]/8"
                      >
                        <span className="shrink-0 font-mono text-[10.5px] font-semibold whitespace-nowrap text-[var(--cad-navy)]">
                          {item.code}
                        </span>
                        <span className="min-w-0 truncate">{item.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
              {epic.title}
            </h1>
          </div>

          {epic.archiveState === 'shipped' ? <StatusSignal label="SHIPPED" tone="teal" /> : null}
        </div>
      </GlassPanel>
    </div>
  )
}
