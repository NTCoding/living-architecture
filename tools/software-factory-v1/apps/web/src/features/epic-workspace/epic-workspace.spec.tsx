import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

describe('FactoryApp epic workspace', () => {
  it('lists the eight planning stages', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    const stages = await screen.findByRole('navigation', { name: 'Planning stages' })
    expect(within(stages).getAllByRole('listitem')).toHaveLength(8)
  })

  it('names the epic the address names in its heading', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByRole('heading', { name: 'Software Factory UX' })).toBeInTheDocument()
  })

  it('shows the comment thread T-01 beside the PRD it is about', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByTestId('thread-card-T-01')).toBeInTheDocument()
  })

  it('shows the confirmation page instead of the milestone tickets on the last stage', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(
      <FactoryApp client={client} initialEntries={['/epics/riviere-extraction-workflows-v1']} />,
    )

    expect(await screen.findByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows no milestone tickets beside the PRD', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows no tab strip above the document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })

  it('offers the other epics in a menu', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.getByRole('button', { name: 'Switch epic' })).toHaveAttribute(
      'aria-haspopup',
      'menu',
    )
  })

  it('opens the epic that the person picks from the menu', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    await user.click(screen.getByRole('button', { name: 'Switch epic' }))
    await user.click(screen.getByRole('menuitem', { name: /Cross-Repo Graph Linking/ }))

    expect(
      await screen.findByRole('heading', { name: 'Cross-Repo Graph Linking' }),
    ).toBeInTheDocument()
  })

  it('hides the stage rail when the person collapses it', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByRole('navigation', { name: 'Planning stages' })

    await user.click(screen.getByRole('button', { name: 'Hide the stages' }))

    expect(screen.queryByRole('navigation', { name: 'Planning stages' })).not.toBeInTheDocument()
  })

  it('hides the comments panel when the person collapses it', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByRole('navigation', { name: 'Planning stages' })

    await user.click(screen.getByRole('button', { name: 'Hide the comments' }))

    expect(screen.queryByRole('complementary', { name: 'Comments on the document' })).toBeNull()
  })

  it('shows the stage rail again while the comments panel stays collapsed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByRole('navigation', { name: 'Planning stages' })
    await user.click(screen.getByRole('button', { name: 'Hide the stages' }))
    await user.click(screen.getByRole('button', { name: 'Hide the comments' }))

    await user.click(screen.getByRole('button', { name: 'Stages' }))

    expect(screen.getByRole('navigation', { name: 'Planning stages' })).toBeInTheDocument()
    expect(screen.queryByRole('complementary', { name: 'Comments on the document' })).toBeNull()
  })

  it('shows the comments panel again while the stage rail stays collapsed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByRole('navigation', { name: 'Planning stages' })
    await user.click(screen.getByRole('button', { name: 'Hide the stages' }))
    await user.click(screen.getByRole('button', { name: 'Hide the comments' }))

    await user.click(screen.getByRole('button', { name: '2 open comments' }))

    expect(
      screen.getByRole('complementary', { name: 'Comments on the document' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Planning stages' })).not.toBeInTheDocument()
  })
})
