import type { PlanningDocumentType } from '@software-factory/planning-published-language'
import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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

describe('FactoryApp epic completion stage', () => {
  it('renders completion summary omitting editor controls at planning-complete stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    const summary = within(
      await screen.findByRole('region', { name: 'Planning completion summary' }),
    )
    expect(summary.getByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
    expect(summary.getByText('Nothing else is needed from you.')).toBeInTheDocument()
    expect([
      document.querySelector('[contenteditable]'),
      document.querySelector('.ProseMirror'),
      screen.queryByText('prd.md'),
      screen.queryByRole('textbox'),
      summary.queryByRole('table'),
    ]).toStrictEqual([null, null, null, null, null])
  })

  it('stands the confirmation on the top edge a document card stands on, at the card measure', async () => {
    const documentStep = new LocalFactoryClient({ storage: createMemoryStorage() })
    const documentView = render(
      <FactoryApp
        client={documentStep}
        initialEntries={['/epics/role-check-incremental-cache?stage=delivery-planning']}
      />,
    )
    await screen.findByText('delivery.md')
    const documentCard = readCardPlacement(document.querySelector('.cad-read-crown-sheet'))
    documentView.unmount()

    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    const summary = await screen.findByRole('region', { name: 'Planning completion summary' })
    const confirmationCard = readCardPlacement(summary.closest('.cad-glass-panel'))

    // Both cards take the row directly under the stage strip with no inset of their own, so the
    // confirmation starts on the top edge the document card starts on; the confirmation alone is
    // held at the card measure instead of the column's full width.
    expect({ documentCard, confirmationCard }).toStrictEqual({
      documentCard: {
        rowAfterStageStrip: true,
        rowAddsNoInsetOfItsOwn: true,
        cardAtMeasure: false,
      },
      confirmationCard: {
        rowAfterStageStrip: true,
        rowAddsNoInsetOfItsOwn: true,
        cardAtMeasure: true,
      },
    })
  })

  it('keeps the document open on every stage that writes one', async () => {
    const stages = [
      'problem-definition',
      'solution-exploration',
      'prd',
      'architecture',
      'dogfooding',
      'delivery-planning',
    ]

    for (const stage of stages) {
      const client = new LocalFactoryClient({ storage: createMemoryStorage() })
      const view = render(
        <FactoryApp
          client={client}
          initialEntries={[`/epics/software-factory-ux?stage=${stage}`]}
        />,
      )

      await screen.findByRole('heading', { name: 'Software Factory UX' })
      const fileName = stage === 'delivery-planning' ? 'delivery.md' : `${stage}.md`
      expect([
        screen.queryByRole('region', { name: 'Planning completion summary' }),
        document.querySelector('.ProseMirror'),
        await screen.findByText(fileName),
      ]).toStrictEqual([null, expect.anything(), expect.anything()])
      view.unmount()
    }
  })

  it('turns the last stage into the summary once the previous stage is approved', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    await client.createEpic({
      title: 'Sample Epic',
      summary: 'A standing sample epic.',
      slug: 'sample-epic',
    })

    await approveSixStagesUpToTaskCreation(client)
    const beforeApproval = render(
      <FactoryApp client={client} initialEntries={['/epics/sample-epic']} />,
    )
    expect([
      await screen.findByText(/STAGE 7 OF 8 · TASK CREATION/),
      await screen.findByText('GITHUB ISSUE TRACKER · CONNECTED'),
      document.querySelector('.ProseMirror'),
      screen.queryByRole('region', { name: 'Planning completion summary' }),
    ]).toStrictEqual([expect.anything(), expect.anything(), null, null])
    beforeApproval.unmount()

    await client.transitionEpicStage({ epicSlug: 'sample-epic', action: 'approve-draft' })

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    const summary = within(
      await screen.findByRole('region', { name: 'Planning completion summary' }),
    )
    expect(summary.getByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
    expect([
      document.querySelector('[contenteditable]'),
      screen.queryByRole('textbox'),
      screen.queryByRole('button', { name: 'APPROVE' }),
    ]).toStrictEqual([null, null, null])
  })

  it('displays milestone tickets panel on task-creation stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    await client.createEpic({
      title: 'Sample Epic',
      summary: 'A standing sample epic.',
      slug: 'sample-epic',
    })
    await approveSixStagesUpToTaskCreation(client)

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)
    await screen.findByText(/STAGE 7 OF 8 · TASK CREATION/)

    expect({
      tickets: await screen.findByText('GITHUB ISSUE TRACKER · CONNECTED'),
      confirmation: screen.queryByRole('region', { name: 'Planning completion summary' }),
      editor: document.querySelector('.ProseMirror'),
    }).toStrictEqual({ tickets: expect.anything(), confirmation: null, editor: null })
  })

  it('hides milestone tickets panel once stage advances to planning-complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    await client.createEpic({
      title: 'Sample Epic',
      summary: 'A standing sample epic.',
      slug: 'sample-epic',
    })
    await approveSixStagesUpToTaskCreation(client)
    await client.transitionEpicStage({ epicSlug: 'sample-epic', action: 'approve-draft' })

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)
    await screen.findByRole('region', { name: 'Planning completion summary' })

    expect([
      screen.queryByText('GITHUB ISSUE TRACKER · CONNECTED'),
      document.getElementById('milestone-tickets'),
    ]).toStrictEqual([null, null])
  })

  // A new epic holds one unwritten document per stage, so the agent's draft is written before its
  // stage is approved. Six stages put the epic at task creation, the step before planning complete.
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
      markdown: `# ${document.title}\n\nWritten for the test.\n`,
      expectedRevision: document.revision,
      status: 'draft',
    })
    if (outcome.status !== 'saved') {
      throw new RangeError(`The ${docType} draft was not saved.`)
    }
    return outcome.document.revision
  }
})
