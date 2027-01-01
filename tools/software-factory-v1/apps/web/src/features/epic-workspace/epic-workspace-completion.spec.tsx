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

    const summary = within(await screen.findByRole('region', { name: 'Planning is complete' }))
    expect(summary.getByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
    expect(summary.getByRole('button', { name: 'Open the tickets' })).toBeInTheDocument()
  })

  it('shows no document editor on an epic whose planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    await screen.findByRole('region', { name: 'Planning is complete' })
    expect([
      document.querySelector('[contenteditable]'),
      document.querySelector('.ProseMirror'),
      screen.queryByRole('textbox'),
    ]).toStrictEqual([null, null, null])
  })

  it('shows no table in the completion summary', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    const summary = await screen.findByRole('region', { name: 'Planning is complete' })
    expect(within(summary).queryByRole('table')).not.toBeInTheDocument()
  })

  it.each([
    { stage: 'problem-definition', title: 'Problem Definition: Software Factory UX' },
    { stage: 'solution-exploration', title: 'Solution Exploration: Software Factory UX' },
    { stage: 'prd', title: 'PRD: Software Factory UX' },
    { stage: 'architecture', title: 'Technical Architecture: Software Factory UX' },
    { stage: 'dogfooding', title: 'Dogfooding Plan: Software Factory UX' },
    { stage: 'delivery-planning', title: 'Delivery Plan: Software Factory UX' },
  ])('opens “$title” on the $stage stage', async ({ stage, title }) => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={[`/epics/software-factory-ux?stage=${stage}`]} />,
    )

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
    expect(document.querySelector('.ProseMirror')).not.toBeNull()
    expect(screen.queryByRole('region', { name: 'Planning is complete' })).not.toBeInTheDocument()
  })

  it('shows the milestone tickets on the task creation stage', async () => {
    const client = await epicAtTaskCreation()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    expect(await screen.findByRole('region', { name: 'M1: Foundation' })).toBeInTheDocument()
  })

  it('shows no completion summary on the task creation stage', async () => {
    const client = await epicAtTaskCreation()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    await screen.findByRole('region', { name: 'M1: Foundation' })
    expect(screen.queryByRole('region', { name: 'Planning is complete' })).not.toBeInTheDocument()
  })

  it('shows no document editor on the task creation stage', async () => {
    const client = await epicAtTaskCreation()

    render(<FactoryApp client={client} initialEntries={['/epics/sample-epic']} />)

    await screen.findByRole('region', { name: 'M1: Foundation' })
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
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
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

    await screen.findByRole('region', { name: 'Planning is complete' })
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
