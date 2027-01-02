import type { PlanningDocumentType } from '@software-factory/planning-published-language'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

const STAGE_DOCUMENTS = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery',
] as const

interface CardPlacement {
  readonly rowAfterStageStrip: boolean
  readonly rowAddsNoInsetOfItsOwn: boolean
  readonly cardAtMeasure: boolean
}

// A card padded, centred or given a height by the row that places it moves off the top edge the
// step above it ended on, and a card narrowed away from the column's left edge leaves the reading
// line in the middle of empty space. Both are the row's doing rather than the card's, so both are
// read from the row here.
const CARD_INSET_CLASS_PREFIXES = [
  'min-h-',
  'max-h-',
  'p-',
  'px-',
  'py-',
  'pt-',
  'pb-',
  'm-',
  'mx-',
  'my-',
  'mt-',
  'mb-',
  'justify-',
  'items-',
  'place-content-',
]

function addsInset(className: string): boolean {
  return CARD_INSET_CLASS_PREFIXES.some((prefix) => className.startsWith(prefix))
}

function isRowAfterStageStrip(card: Element | null): boolean {
  const row = card?.parentElement ?? null
  if (row === null) {
    return false
  }
  const column = row.parentElement
  return column !== null && Array.from(column.children).indexOf(row) === 1
}

function readCardPlacement(card: Element | null): CardPlacement {
  const row = card?.parentElement ?? null
  const rowClasses = typeof row?.className === 'string' ? row.className.split(/\s+/) : []
  return {
    rowAfterStageStrip: isRowAfterStageStrip(card),
    rowAddsNoInsetOfItsOwn: rowClasses.length > 0 && !rowClasses.some(addsInset),
    cardAtMeasure: rowClasses.includes('cad-prose-measure'),
  }
}

async function approveSixStagesUpToTaskCreation(client: LocalFactoryClient): Promise<void> {
  for (const docType of STAGE_DOCUMENTS) {
    const readRevision = await writeAgentDraft(client, docType)
    await client.transitionEpicStage({
      epicSlug: 'sample-epic',
      action: 'approve-draft',
      readRevision,
    })
  }
  const workspace = await client.getEpicWorkspace('sample-epic')
  expect(workspace.epic.stage).toBe('task-creation')
}

async function writeAgentDraft(
  client: LocalFactoryClient,
  docType: PlanningDocumentType,
): Promise<string> {
  const workspace = await client.getEpicWorkspace('sample-epic')
  const document = workspace.documents.find((candidate) => candidate.docType === docType)
  if (document === undefined) {
    throw new RangeError(`The epic holds no ${docType} document.`)
  }
  const outcome = await client.writeDocument({
    epicSlug: 'sample-epic',
    docType,
    markdown: `# ${document.title}\n\n### M1: Foundation\n\n#### D1.1: Build the store (#501)\n`,
    expectedRevision: document.revision,
    status: 'draft',
  })
  if (outcome.status !== 'saved') {
    throw new RangeError(`The ${docType} draft was not saved.`)
  }
  return outcome.document.revision
}

async function epicAtTaskCreation(): Promise<LocalFactoryClient> {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  await client.createEpic({
    title: 'Sample Epic',
    summary: 'A standing sample epic.',
    slug: 'sample-epic',
  })
  await approveSixStagesUpToTaskCreation(client)
  return client
}

async function epicWithPlanningComplete(): Promise<LocalFactoryClient> {
  const client = await epicAtTaskCreation()
  await client.transitionEpicStage({ epicSlug: 'sample-epic', action: 'approve-draft' })
  return client
}

describe('FactoryApp epic completion stage', () => {
  it('shows the completion summary on an epic whose planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    const summary = within(
      await screen.findByRole('region', { name: 'Planning completion summary' }),
    )
    expect(summary.getByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
    expect(summary.getByRole('link', { name: 'Go to the tickets' })).toBeInTheDocument()
    expect(
      summary.queryByRole('button', { name: 'Mark this epic as shipped' }),
    ).not.toBeInTheDocument()
  })

  it('shows no document editor on an epic whose planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    await screen.findByRole('region', { name: 'Planning completion summary' })
    expect([
      document.querySelector('[contenteditable]'),
      document.querySelector('.ProseMirror'),
      screen.queryByText('prd.md'),
      screen.queryByRole('textbox'),
    ]).toStrictEqual([null, null, null, null])
  })

  it('shows no table in the completion summary', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    const summary = await screen.findByRole('region', { name: 'Planning completion summary' })
    expect(within(summary).queryByRole('table')).not.toBeInTheDocument()
  })

  it('places a document card directly under the stage strip at the full column width', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp
        client={client}
        initialEntries={['/epics/role-check-incremental-cache?stage=delivery-planning']}
      />,
    )

    await screen.findByText('delivery.md')
    expect(readCardPlacement(document.querySelector('.cad-read-crown-sheet'))).toStrictEqual({
      rowAfterStageStrip: true,
      rowAddsNoInsetOfItsOwn: true,
      cardAtMeasure: false,
    })
  })

  it('places the completion summary directly under the stage strip at the prose measure', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    const summary = await screen.findByRole('region', { name: 'Planning completion summary' })
    expect(readCardPlacement(summary.closest('.cad-glass-panel'))).toStrictEqual({
      rowAfterStageStrip: true,
      rowAddsNoInsetOfItsOwn: true,
      cardAtMeasure: true,
    })
  })

  it.each([
    { stage: 'problem-definition', fileName: 'problem-definition.md' },
    { stage: 'solution-exploration', fileName: 'solution-exploration.md' },
    { stage: 'prd', fileName: 'prd.md' },
    { stage: 'architecture', fileName: 'architecture.md' },
    { stage: 'dogfooding', fileName: 'dogfooding.md' },
    { stage: 'delivery-planning', fileName: 'delivery.md' },
  ])(
    'opens $fileName instead of the completion summary on the $stage stage',
    async ({ stage, fileName }) => {
      const client = new LocalFactoryClient({ storage: createMemoryStorage() })

      render(
        <FactoryApp
          client={client}
          initialEntries={[`/epics/role-check-incremental-cache?stage=${stage}`]}
        />,
      )

      expect(await screen.findByText(fileName)).toBeInTheDocument()
      expect(document.querySelector('.ProseMirror')).not.toBeNull()
      expect(
        screen.queryByRole('region', { name: 'Planning completion summary' }),
      ).not.toBeInTheDocument()
    },
  )

  it('shows the milestone tickets on the task creation stage', async () => {
    const client = await epicAtTaskCreation()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    expect(await screen.findByText(/STAGE 7 OF 8 · TASK CREATION/)).toBeInTheDocument()
    expect(await screen.findByText('GITHUB ISSUE TRACKER · CONNECTED')).toBeInTheDocument()
  })

  it('shows no completion summary on the task creation stage', async () => {
    const client = await epicAtTaskCreation()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    await screen.findByText('GITHUB ISSUE TRACKER · CONNECTED')
    expect(
      screen.queryByRole('region', { name: 'Planning completion summary' }),
    ).not.toBeInTheDocument()
  })

  it('shows no document editor on the task creation stage', async () => {
    const client = await epicAtTaskCreation()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    await screen.findByText('GITHUB ISSUE TRACKER · CONNECTED')
    expect(document.querySelector('.ProseMirror')).toBeNull()
  })

  it('shows the completion summary once the task creation stage is approved', async () => {
    const client = await epicWithPlanningComplete()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    expect(await screen.findByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
  })

  it('offers nothing to approve once the task creation stage is approved', async () => {
    const client = await epicWithPlanningComplete()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    await screen.findByRole('heading', { name: 'Planning is complete' })
    expect(screen.queryByRole('button', { name: 'APPROVE' })).not.toBeInTheDocument()
  })

  it('offers nothing to edit once the task creation stage is approved', async () => {
    const client = await epicWithPlanningComplete()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    await screen.findByRole('heading', { name: 'Planning is complete' })
    expect(document.querySelector('[contenteditable]')).toBeNull()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('hides the milestone tickets once planning is complete', async () => {
    const client = await epicWithPlanningComplete()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    await screen.findByRole('region', { name: 'Planning completion summary' })
    expect(screen.queryByText('GITHUB ISSUE TRACKER · CONNECTED')).not.toBeInTheDocument()
    expect(document.getElementById('milestone-tickets')).toBeNull()
  })
})
