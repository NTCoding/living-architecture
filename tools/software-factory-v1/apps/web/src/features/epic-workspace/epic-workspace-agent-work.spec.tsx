import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

describe('FactoryApp epic workspace agent work', () => {
  it('shows that the agent writes your questions while it prepares the stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    const sheet = await screen.findByRole('status')
    expect(within(sheet).getByRole('heading', { name: 'Architecture' })).toBeInTheDocument()
    expect(within(sheet).getByText('The agent is writing your questions')).toBeInTheDocument()
  })

  it('shows above the sheet that the person has nothing to do', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/eclair-filters?doc=architecture']} />,
    )

    const gateBar = within(await screen.findByRole('region', { name: 'What to do in this stage' }))
    expect(gateBar.getByText('Agent writes questions')).toBeInTheDocument()
    expect(gateBar.getByText('You don’t have to do anything now.')).toBeInTheDocument()
    expect(gateBar.queryByRole('button')).not.toBeInTheDocument()
  })

  it('claims no agent work once planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    await screen.findByText('Mark the epic as shipped')
    expect(screen.queryByText(/The agent is/)).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('offers no Save button once planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    await screen.findByRole('region', { name: 'Planning is complete' })
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('claims no agent work while the questionnaire asks you for answers', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)

    expect(await screen.findByRole('button', { name: 'Send the answers' })).toBeInTheDocument()
    expect(screen.queryByText(/The agent is/)).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('claims no agent work while the epic waits for approval', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText(/The agent is/)).not.toBeInTheDocument()
  })
})
