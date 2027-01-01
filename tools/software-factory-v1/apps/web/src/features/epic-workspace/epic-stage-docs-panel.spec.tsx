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
const THE_ROW_A_1280_WINDOW_GIVES_THE_WORKSPACE = 1008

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

function commentsAreOpen(): boolean {
  return screen.queryByRole('complementary', { name: 'Comments on the document' }) !== null
}

beforeEach(() => {
  ReportingResizeObserver.installed.length = 0
  vi.stubGlobal('ResizeObserver', ReportingResizeObserver)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('EpicStageDocsPanel', () => {
  it('places the stages, the document and the comments beside each other', async () => {
    renderPanel(await WORKSPACE)

    expect(rowSlotCount()).toBe(3)
    expect(rowSlot(0)).toContainElement(screen.getByRole('navigation', { name: 'Planning stages' }))
    expect(rowSlot(1).querySelector('.ProseMirror')).not.toBeNull()
    expect(rowSlot(2)).toBe(screen.getByRole('complementary', { name: 'Comments on the document' }))
  })

  it('limits the lines of the prose to the measure of a document', () => {
    expect(missingTokens('max-width: var(--cad-doc-measure);')).toStrictEqual([])
  })

  it('sizes the comments column with its width token', () => {
    expect(
      missingTokens(
        '.cad-comment-margin-column {\n  flex: none;\n  width: var(--cad-margin-plate-w);',
      ),
    ).toStrictEqual([])
  })

  it('puts the gate bar at the head of the document column', async () => {
    renderPanel(await WORKSPACE)

    expect(headsTheDocumentColumn(gateBarSeat())).toBe(true)
  })

  it('offers Approve in the gate bar', async () => {
    renderPanel(await WORKSPACE)

    expect(gateBarSeat()).toContainElement(screen.getByRole('button', { name: 'Approve' }))
  })

  it('sticks the gate bar to the top of the page while the document scrolls', () => {
    expect(missingTokens('.cad-gate-bar-seat {\n  position: sticky;\n  top: 0;')).toStrictEqual([])
  })

  it('hides the prose that scrolls behind the gate bar with the paper canvas', () => {
    expect(missingTokens('background: linear-gradient(var(--cad-paper)')).toStrictEqual([])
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

describe('EpicStageDocsPanel in a narrow window', () => {
  it('shows the comments in a row that is wide enough', async () => {
    renderPanel(await WORKSPACE)

    reportRowWidth(WIDE_ROW_WIDTH)

    expect(commentsAreOpen()).toBe(true)
    expect(document.querySelectorAll('[data-plate-id]')).toHaveLength(2)
  })

  it.each([THE_ROW_A_1280_WINDOW_GIVES_THE_WORKSPACE, NARROW_ROW_WIDTH])(
    'closes the comments when the row becomes %ipx wide',
    async (width) => {
      renderPanel(await WORKSPACE)
      reportRowWidth(WIDE_ROW_WIDTH)

      reportRowWidth(width)

      expect(commentsAreOpen()).toBe(false)
    },
  )

  it.each(['2 open comments', 'Show the comments'])(
    'opens the comments in a narrow row when the person presses “%s”',
    async (name) => {
      const user = userEvent.setup()
      renderPanel(await WORKSPACE)
      reportRowWidth(NARROW_ROW_WIDTH)

      await user.click(screen.getByRole('button', { name }))

      expect(commentsAreOpen()).toBe(true)
    },
  )
})
