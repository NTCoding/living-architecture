import type { PlanningStageRailRow } from '@software-factory/planning-published-language'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { FactoryClientProvider } from '../../runtime/factory-context'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import type { FactoryEpicWorkspaceData } from '../../runtime/factory-client'
import { EpicStageDocsPanel } from './epic-stage-docs-panel'

const TOKENS_CSS = readFileSync(resolve('src/design-system/tokens/tokens.css'), 'utf8')
const EPIC_SLUG = 'software-factory-ux'
const NARROW_ROW_WIDTH = 950
const WIDE_ROW_WIDTH = 1193
const THE_ROW_A_1280_WINDOW_GIVES_THE_WORKSPACE = 1018

function missingTokens(...snippets: readonly string[]): readonly string[] {
  return snippets.filter((snippet) => !TOKENS_CSS.includes(snippet))
}

class MissingPanelElementError extends Error {
  constructor(label: string) {
    super(`Expected ${label} to be present`)
    this.name = 'MissingPanelElementError'
  }
}

// jsdom lays nothing out, so the width a row reports is handed to it by the test. Every observer the
// panel installs is kept here, and a test tells it how wide the row it watches turned out to be.
class ReportingResizeObserver implements ResizeObserver {
  static readonly installed: ReportingResizeObserver[] = []
  readonly report: ResizeObserverCallback

  constructor(report: ResizeObserverCallback) {
    this.report = report
    ReportingResizeObserver.installed.push(this)
  }

  observe(): void {
    return undefined
  }

  unobserve(): void {
    return undefined
  }

  disconnect(): void {
    return undefined
  }
}

function contentRectOf(width: number): DOMRectReadOnly {
  return {
    x: 0,
    y: 0,
    width,
    height: 0,
    top: 0,
    right: width,
    bottom: 0,
    left: 0,
    toJSON: () => ({ width }),
  }
}

function reportRowWidth(width: number): void {
  const row = document.querySelector('[data-workspace-row]')
  if (row === null) {
    throw new MissingPanelElementError('the workspace row')
  }
  act(() => {
    for (const observer of ReportingResizeObserver.installed) {
      const size: ResizeObserverSize = { inlineSize: width, blockSize: 0 }
      observer.report(
        [
          {
            target: row,
            contentRect: contentRectOf(width),
            borderBoxSize: [size],
            contentBoxSize: [size],
            devicePixelContentBoxSize: [size],
          },
        ],
        observer,
      )
    }
  })
}

const WORKSPACE = new LocalFactoryClient({ storage: createMemoryStorage() }).getEpicWorkspace(
  EPIC_SLUG,
)

function prdRow(workspace: FactoryEpicWorkspaceData): PlanningStageRailRow {
  const row = workspace.stageRail.find((candidate) => candidate.stage === 'prd')
  if (row === undefined) {
    throw new MissingPanelElementError('the PRD row of the stage rail')
  }
  return row
}

function completionRow(workspace: FactoryEpicWorkspaceData): PlanningStageRailRow {
  const row = workspace.stageRail.find((candidate) => candidate.stage === 'planning-complete')
  if (row === undefined) {
    throw new MissingPanelElementError('the Planning complete row of the stage rail')
  }
  return row
}

function renderPanel(
  workspace: FactoryEpicWorkspaceData,
  selectedRow: PlanningStageRailRow = prdRow(workspace),
): void {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  render(
    <FactoryClientProvider client={client}>
      <EpicStageDocsPanel
        workspace={workspace}
        selectedRailRow={selectedRow}
        activeDocType="prd"
        activeDocument={workspace.documents.find((document) => document.docType === 'prd')}
        selectedThreadId={undefined}
        milestones={undefined}
        milestonesLoading={false}
        saveState="saved"
        conflictMessage={undefined}
        busy={false}
        onSelectStage={vi.fn()}
        onSelectThread={vi.fn()}
        onMarkDirty={vi.fn()}
        onSaveMarkdown={vi.fn(async () => 'revision-saved')}
        resetDocumentFeedback={vi.fn()}
        reloadWorkspace={vi.fn(async () => undefined)}
        runBusyAction={vi.fn(async () => undefined)}
        onEpicMoved={vi.fn()}
      />
    </FactoryClientProvider>,
  )
}

function rowSlot(index: number): Element {
  const row = document.querySelector('[data-workspace-row]')
  const slot = row === null ? undefined : [...row.children][index]
  if (slot === undefined) {
    throw new MissingPanelElementError(`slot ${String(index)} of the workspace row`)
  }
  return slot
}

function rowSlotCount(): number {
  const row = document.querySelector('[data-workspace-row]')
  return row === null ? 0 : row.children.length
}

function trackOf(slot: Element): string | undefined {
  return ['col-start-1', 'col-start-3', 'col-start-4'].find((track) =>
    slot.classList.contains(track),
  )
}

function headsTheDocumentColumn(seat: Element): boolean {
  return [...rowSlot(1).children].indexOf(seat) === 0
}

function gateBarSeat(): Element {
  const seat = document.querySelector('.cad-gate-bar-seat')
  if (seat === null) {
    throw new MissingPanelElementError('the sticky seat of the gate bar')
  }
  return seat
}

function marginOpenState(): string | null {
  return document.querySelector('[data-workspace-row]')?.getAttribute('data-margin-open') ?? null
}

beforeEach(() => {
  ReportingResizeObserver.installed.length = 0
  vi.stubGlobal('ResizeObserver', ReportingResizeObserver)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('EpicStageDocsPanel', () => {
  it('places the stage rail, the document, the comments in grid columns 1, 3, 4', async () => {
    renderPanel(await WORKSPACE)

    const slots = Array.from({ length: rowSlotCount() }, (_unused, index) => rowSlot(index))
    expect(document.querySelector('[data-workspace-row]')).toHaveClass('cad-workspace-row')
    expect(slots.map(trackOf)).toStrictEqual(['col-start-1', 'col-start-3', 'col-start-4'])
  })

  it('sizes the document column with the prose measure token', () => {
    expect(
      missingTokens('.cad-workspace-row {', 'minmax(0, var(--cad-doc-measure))'),
    ).toStrictEqual([])
  })

  it('sizes the comments column with the margin track token', () => {
    expect(
      missingTokens(
        'var(--cad-margin-track)',
        '--cad-margin-track: var(--cad-margin-seat);',
        '--cad-margin-track: auto;',
      ),
    ).toStrictEqual([])
  })

  it('puts the gate bar at the head of the document column', async () => {
    renderPanel(await WORKSPACE)

    expect(headsTheDocumentColumn(gateBarSeat())).toBe(true)
  })

  it('offers APPROVE in the gate bar', async () => {
    renderPanel(await WORKSPACE)

    expect(gateBarSeat()).toContainElement(screen.getByRole('button', { name: 'APPROVE' }))
  })

  it('sticks the gate bar to the top of the page while the document scrolls', () => {
    expect(
      missingTokens('.cad-gate-bar-seat {', 'position: sticky;', 'top: -0.25rem;'),
    ).toStrictEqual([])
  })

  it('hides the prose that scrolls behind the gate bar with the paper canvas', () => {
    expect(missingTokens('background: var(--cad-paper);', 'padding-bottom: 6.5px;')).toStrictEqual(
      [],
    )
  })

  it('does not scroll the document column on its own', async () => {
    renderPanel(await WORKSPACE)

    const documentColumn = rowSlot(1)
    expect(documentColumn.className).not.toContain('overflow-y-auto')
    expect(documentColumn.className).not.toContain('min-h-0')
  })

  it('does not scroll the comments column on its own', async () => {
    renderPanel(await WORKSPACE)

    const marginColumn = rowSlot(2)
    expect(marginColumn.querySelector('[data-plate-area]')).not.toBeNull()
    expect(marginColumn.querySelector('[data-plate-viewport]')).toBeNull()
  })
})

describe('EpicStageDocsPanel responsive margin', () => {
  it('shows the comments in the row that a window of 1280px gives the workspace', async () => {
    renderPanel(await WORKSPACE)

    reportRowWidth(THE_ROW_A_1280_WINDOW_GIVES_THE_WORKSPACE)

    expect({
      margin: screen.queryByRole('complementary', { name: 'Document margin threads' }) !== null,
      openState: marginOpenState(),
      plates: document.querySelectorAll('[data-plate-id]').length,
    }).toStrictEqual({ margin: true, openState: 'true', plates: 2 })
  })

  it('hides the comments when the row becomes too narrow for them', async () => {
    renderPanel(await WORKSPACE)
    reportRowWidth(WIDE_ROW_WIDTH)
    const openStateOfTheWideRow = marginOpenState()

    reportRowWidth(NARROW_ROW_WIDTH)

    expect({
      openStateOfTheWideRow,
      openStateOfTheNarrowRow: marginOpenState(),
      margin: screen.queryByRole('complementary', { name: 'Document margin threads' }) !== null,
    }).toStrictEqual({
      openStateOfTheWideRow: 'true',
      openStateOfTheNarrowRow: 'false',
      margin: false,
    })
  })

  it('offers the Comments button in a row that is too narrow for the comments', async () => {
    renderPanel(await WORKSPACE)

    reportRowWidth(NARROW_ROW_WIDTH)

    expect(screen.getByRole('button', { name: 'Comments' })).toBeInTheDocument()
  })

  it('shows the comments in a narrow row once the reader presses Comments', async () => {
    const user = userEvent.setup()
    renderPanel(await WORKSPACE)
    reportRowWidth(NARROW_ROW_WIDTH)

    await user.click(screen.getByRole('button', { name: 'Comments' }))

    expect({
      margin: screen.queryByRole('complementary', { name: 'Document margin threads' }) !== null,
      openState: marginOpenState(),
    }).toStrictEqual({ margin: true, openState: 'true' })
  })

  it('keeps the comments column empty in a wide row when the stage has no document', async () => {
    const workspace = await WORKSPACE
    renderPanel(workspace, completionRow(workspace))

    reportRowWidth(WIDE_ROW_WIDTH)

    expect({
      text: rowSlot(2).textContent,
      column: rowSlot(2).querySelector('.cad-comment-margin-column') !== null,
    }).toStrictEqual({ text: '', column: true })
  })

  it('gives the comments column no room in a narrow row when the stage has no document', async () => {
    const workspace = await WORKSPACE
    renderPanel(workspace, completionRow(workspace))

    reportRowWidth(NARROW_ROW_WIDTH)

    expect({
      column: rowSlot(2).querySelector('.cad-comment-margin-column') !== null,
      openState: marginOpenState(),
    }).toStrictEqual({ column: false, openState: 'false' })
  })
})
