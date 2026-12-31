import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

describe('FactoryApp epic workspace agent work', () => {
  it('shows the agent composing your questions while it prepares the stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    const sheet = await screen.findByRole('status')

    expect(within(sheet).getByRole('heading', { name: 'Architecture' })).toBeInTheDocument()
    expect(within(sheet).getByText('Composing your questions')).toBeInTheDocument()
    expect(within(sheet).getByText('The agent is composing your questions.')).toBeInTheDocument()
  })

  it('reads PREPARING in the stage strip while the agent prepares the stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    expect(await screen.findByText('STAGE 4 OF 8 · ARCHITECTURE · PREPARING')).toBeInTheDocument()
  })

  it('reads PREPARING on the sheet while the agent prepares the stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    const sheet = await screen.findByRole('status')
    expect(within(sheet).getByText('PREPARING')).toBeInTheDocument()
    expect(within(sheet).queryByText('AI drafting')).not.toBeInTheDocument()
  })

  it('claims the agent is working only on the sheet while it prepares the stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    const sheet = await screen.findByRole('status')
    expect(within(sheet).getByText('Composing your questions')).toBeInTheDocument()
    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
    expect(document.querySelector('.cad-work-cube-body')).toBeNull()
  })

  it('names the file of the document the agent prepares', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    expect(await screen.findByText('architecture.md')).toBeInTheDocument()
  })

  it('claims no agent work once planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    expect(await screen.findByText('STAGE 8 OF 8 · PLANNING COMPLETE')).toBeInTheDocument()
    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('offers no Save button once planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    await screen.findByText('STAGE 8 OF 8 · PLANNING COMPLETE')
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('claims no agent work while the questionnaire asks you for answers', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)

    expect(
      await screen.findByText('STAGE 1 OF 8 · PROBLEM DEFINITION · PREPARING'),
    ).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Send the answers' })).toBeInTheDocument()
    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('claims no agent work while the epic waits for approval', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText('THE AGENT IS WORKING')).not.toBeInTheDocument()
  })
})
