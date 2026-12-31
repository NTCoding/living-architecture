import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

describe('FactoryApp epic workspace', () => {
  it('counts the eight planning stages in the stage rail', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByText('Stages (8)')).toBeInTheDocument()
  })

  it('names the epic the address names in its heading', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByRole('heading', { name: 'Software Factory UX' })).toBeInTheDocument()
  })

  it('shows the comment thread T-01 beside the PRD it is about', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByText(/T-01/)).toBeInTheDocument()
  })

  it('shows the confirmation page instead of the milestone tickets on the last stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/riviere-extraction-workflows-v1']} />,
    )

    expect(await screen.findByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
    expect(screen.queryByText(/GITHUB ISSUE TRACKER/i)).not.toBeInTheDocument()
  })

  it('shows no milestone tickets beside the PRD', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByText(/GITHUB ISSUE TRACKER/i)).not.toBeInTheDocument()
  })

  it('shows no tab strip above the document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })

  it('offers the other epics in the menu of the code badge', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByLabelText('Switch epic')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'EP-15' })).toHaveAttribute('aria-haspopup', 'menu')
  })

  it('opens the epic the reader picks from the code badge', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    await user.click(screen.getByRole('button', { name: 'EP-15' }))
    await user.click(screen.getByRole('menuitem', { name: /Cross-Repo Graph Linking/ }))

    expect(
      await screen.findByRole('heading', { name: 'Cross-Repo Graph Linking' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'EP-16' })).toBeInTheDocument()
  })

  it('hides the stage rail when the reader collapses it', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText('Stages (8)')

    await user.click(screen.getByRole('button', { name: 'Collapse stage rail' }))

    expect(screen.queryByText('Stages (8)')).not.toBeInTheDocument()
  })

  it('hides the comments panel when the reader collapses it', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText('Stages (8)')

    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))

    expect(screen.queryByRole('complementary', { name: 'Document margin threads' })).toBeNull()
  })

  it('shows the stage rail again while the comments panel stays collapsed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText('Stages (8)')
    await user.click(screen.getByRole('button', { name: 'Collapse stage rail' }))
    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))

    await user.click(screen.getByRole('button', { name: 'Stages' }))

    expect(screen.getByText('Stages (8)')).toBeInTheDocument()
    expect(screen.queryByRole('complementary', { name: 'Document margin threads' })).toBeNull()
  })

  it('shows the comments panel again while the stage rail stays collapsed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText('Stages (8)')
    await user.click(screen.getByRole('button', { name: 'Collapse stage rail' }))
    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))

    await user.click(screen.getByRole('button', { name: 'Comments' }))

    expect(
      screen.getByRole('complementary', { name: 'Document margin threads' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Stages (8)')).not.toBeInTheDocument()
  })
})
