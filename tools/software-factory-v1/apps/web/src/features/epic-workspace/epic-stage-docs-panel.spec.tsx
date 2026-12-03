import type { PlanningStageRailRow } from '@software-factory/planning-published-language'
import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

function createMemoryStorage(): KeyValueStorage {
  const entries = new Map<string, string>()
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    },
  }
}

const WORKSPACE = new LocalFactoryClient({ storage: createMemoryStorage() }).getEpicWorkspace(EPIC_SLUG)

function prdRow(workspace: FactoryEpicWorkspaceData): PlanningStageRailRow {
  const row = workspace.stageRail.find((candidate) => candidate.stage === 'prd')
  if (row === undefined) {
    throw new MissingPanelElementError('the PRD row of the stage rail')
  }
  return row
}

function renderPanel(workspace: FactoryEpicWorkspaceData): void {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  render(
    <FactoryClientProvider client={client}>
      <EpicStageDocsPanel
        workspace={workspace}
        selectedRailRow={prdRow(workspace)}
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
        onSaveMarkdown={vi.fn(async () => true)}
        resetDocumentFeedback={vi.fn()}
        reloadWorkspace={vi.fn(async () => undefined)}
        runBusyAction={vi.fn(async () => undefined)}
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
  return ['col-start-1', 'col-start-3', 'col-start-4'].find((track) => slot.classList.contains(track))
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

describe('the workspace row layout', () => {
  it('lays the stage rail, the prose measure and the margin seat out in five token-driven tracks', async () => {
    renderPanel(await WORKSPACE)
    const slots = Array.from({ length: rowSlotCount() }, (_unused, index) => rowSlot(index))

    expect({
      row: document.querySelector('[data-workspace-row]')?.classList.contains('cad-workspace-row'),
      tracks: slots.map(trackOf),
      tokens: missingTokens(
        '.cad-workspace-row {',
        'minmax(0, var(--cad-doc-measure))',
        'var(--cad-margin-track)',
        '--cad-margin-track: var(--cad-margin-seat);',
        '--cad-margin-track: auto;',
      ),
    }).toStrictEqual({
      row: true,
      tracks: ['col-start-1', 'col-start-3', 'col-start-4'],
      tokens: [],
    })
  })

  it('keeps the gate bar at the head of the one scroll seat with the paper canvas behind it', async () => {
    renderPanel(await WORKSPACE)

    expect({
      seatHeadsTheDocumentColumn: headsTheDocumentColumn(gateBarSeat()),
      approvalStillInTheBar: screen.queryByRole('button', { name: 'APPROVE' }) !== null,
      tokens: missingTokens(
        '.cad-gate-bar-seat {',
        'position: sticky;',
        'top: -0.25rem;',
        'background: var(--cad-paper);',
        'padding-bottom: 6.5px;',
      ),
    }).toStrictEqual({ seatHeadsTheDocumentColumn: true, approvalStillInTheBar: true, tokens: [] })
  })

  it('leaves the whole document to the one scroll seat instead of scrolling the centre column', async () => {
    renderPanel(await WORKSPACE)
    const documentColumn = rowSlot(1)
    const marginColumn = rowSlot(2)

    expect({
      documentColumnScrolls: documentColumn.className.includes('overflow-y-auto'),
      documentColumnConstrainsItsHeight: documentColumn.className.includes('min-h-0'),
      marginHasAScrollViewport: marginColumn.querySelector('[data-plate-viewport]') !== null,
      marginHasAPlateArea: marginColumn.querySelector('[data-plate-area]') !== null,
    }).toStrictEqual({
      documentColumnScrolls: false,
      documentColumnConstrainsItsHeight: false,
      marginHasAScrollViewport: false,
      marginHasAPlateArea: true,
    })
  })
})

describe('the comment margin in a narrow row', () => {
  it('keeps the margin on the page in the row a 1280 window gives the workspace', async () => {
    renderPanel(await WORKSPACE)

    reportRowWidth(THE_ROW_A_1280_WINDOW_GIVES_THE_WORKSPACE)

    expect({
      margin: screen.queryByRole('complementary', { name: 'Document margin threads' }) !== null,
      openState: marginOpenState(),
      plates: document.querySelectorAll('[data-plate-id]').length,
    }).toStrictEqual({ margin: true, openState: 'true', plates: 2 })
  })

  it('gives the margin seat back to the prose and keeps the control that opens it again', async () => {
    renderPanel(await WORKSPACE)
    reportRowWidth(WIDE_ROW_WIDTH)
    const heldOpen = marginOpenState()

    reportRowWidth(NARROW_ROW_WIDTH)

    expect({
      heldOpen,
      margin: screen.queryByRole('complementary', { name: 'Document margin threads' }) !== null,
      openState: marginOpenState(),
      control: screen.queryByRole('button', { name: 'Expand threads panel' }) !== null,
    }).toStrictEqual({ heldOpen: 'true', margin: false, openState: 'false', control: true })
  })

  it('opens the margin for a reader who asks for it at that width', async () => {
    const user = userEvent.setup()
    renderPanel(await WORKSPACE)
    reportRowWidth(NARROW_ROW_WIDTH)

    await user.click(screen.getByRole('button', { name: 'Expand threads panel' }))

    expect({
      margin: screen.queryByRole('complementary', { name: 'Document margin threads' }) !== null,
      openState: marginOpenState(),
    }).toStrictEqual({ margin: true, openState: 'true' })
  })
})
