import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { proseEditorHost } from './__fixtures__/prose-editor-selection'
import { requiredElement } from './__fixtures__/workspace-dom-fixtures'

class RefusedAcknowledgeError extends Error {
  constructor() {
    super('Acknowledge bookkeeping failed.')
    this.name = 'RefusedAcknowledgeError'
  }
}

describe('FactoryApp epic workspace document', () => {
  it('fills the centre column with the document card', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText('Stages (8)')
    expect(
      requiredElement(document.querySelector('.cad-read-crown-sheet'), 'the document card'),
    ).not.toHaveClass('cad-prose-measure')
  })

  it('keeps the prose to its reading measure while the threads panel is open', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText('Stages (8)')
    expect(
      requiredElement(document.querySelector('.cad-tiptap-editor'), 'the prose editor'),
    ).toHaveClass('cad-prose-measure')
  })

  it('lets the prose fill the document card once the threads panel is collapsed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText('Stages (8)')

    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))

    expect(
      requiredElement(document.querySelector('.cad-tiptap-editor'), 'the prose editor'),
    ).not.toHaveClass('cad-prose-measure')
  })

  it('acknowledges the unread agent edit E-01 once when the document opens', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const acknowledge = vi.spyOn(client, 'acknowledgeAgentEdit')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    await waitFor(() => {
      expect(acknowledge).toHaveBeenCalledWith({
        epicSlug: 'software-factory-ux',
        noticeId: 'E-01',
      })
    })
    expect(acknowledge).toHaveBeenCalledTimes(1)
  })

  it('saves an edit after the acknowledgement of an agent edit was refused', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const acknowledge = vi
      .spyOn(client, 'acknowledgeAgentEdit')
      .mockRejectedValue(new RefusedAcknowledgeError())
    const writeDocument = vi.spyOn(client, 'writeDocument')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await waitFor(() => {
      expect(acknowledge).toHaveBeenCalledTimes(1)
    })

    proseEditorHost().focus()
    await user.keyboard('Edited ')

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
  })

  it('does not acknowledge an agent edit again after the acknowledgement was refused', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const acknowledge = vi
      .spyOn(client, 'acknowledgeAgentEdit')
      .mockRejectedValue(new RefusedAcknowledgeError())
    const writeDocument = vi.spyOn(client, 'writeDocument')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await waitFor(() => {
      expect(acknowledge).toHaveBeenCalledTimes(1)
    })

    proseEditorHost().focus()
    await user.keyboard('Edited ')
    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })

    expect(acknowledge).toHaveBeenCalledTimes(1)
  })

  it('shows no Acknowledge button in the document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    expect(screen.queryByRole('button', { name: 'Acknowledge' })).not.toBeInTheDocument()
  })

  it('shows no banner about an agent edit in the document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    expect(screen.queryByText(/Agent edit (applied|proposed)/i)).not.toBeInTheDocument()
  })

  it('shows no toolbar row above the document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByText(/EDITABLE/)).not.toBeInTheDocument()
    expect(screen.queryByText(/artifacts\/planning/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rich' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Comment' })).not.toBeInTheDocument()
  })

  it('offers no Save button', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('heading', { name: 'Software Factory UX' })
    expect(screen.queryByText('saved')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('saves an edit without the reader asking for it', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByRole('heading', { name: 'Software Factory UX' })

    proseEditorHost().focus()
    await user.keyboard('Edited ')

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
  })

  it('shows neither “unsaved” nor “saving” while an edit waits to be saved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)

    proseEditorHost().focus()
    await user.keyboard('Edited ')

    expect(await screen.findByRole('button', { name: 'Desynced · Notify agent' })).toBeEnabled()
    expect(screen.queryByText('unsaved')).not.toBeInTheDocument()
    expect(screen.queryByText('saving')).not.toBeInTheDocument()
  })

  it('does not show “unsaved” once the edit is saved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)

    proseEditorHost().focus()
    await user.keyboard('Edited ')
    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })

    expect(screen.queryByText('unsaved')).not.toBeInTheDocument()
  })

  it('saves the edit when the reader presses the sync control', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)
    proseEditorHost().focus()
    await user.keyboard('Edited ')

    await user.click(await screen.findByRole('button', { name: 'Desynced · Notify agent' }))

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
  })
})
