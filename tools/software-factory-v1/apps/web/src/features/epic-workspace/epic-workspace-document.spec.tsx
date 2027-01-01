import { render, screen, waitFor, within } from '@testing-library/react'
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
  it('keeps the document to its reading measure when the comments close', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await user.click(await screen.findByRole('button', { name: 'Hide the comments' }))

    expect(
      requiredElement(document.querySelector('.cad-tiptap-editor'), 'the prose editor').closest(
        '.cad-prose-measure',
      ),
    ).not.toBeNull()
  })

  it('acknowledges the unread agent edit E-01 once when the document opens', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const acknowledge = vi.spyOn(client, 'acknowledgeAgentEdit')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByTestId('thread-card-T-01')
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

  it('shows what the agent changed until the person closes the notice', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    const notice = await screen.findByRole('region', { name: 'Changes of the agent' })
    expect(notice).toHaveTextContent('Added what happens to a comment when its passage changes.')

    await user.click(within(notice).getByRole('button', { name: 'Close' }))

    expect(notice).not.toBeInTheDocument()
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
    await screen.findByTestId('thread-card-T-01')

    proseEditorHost().focus()
    await user.keyboard('Edited ')

    expect(await screen.findByRole('button', { name: 'Send my edits to the agent' })).toBeEnabled()
    expect(screen.queryByText('unsaved')).not.toBeInTheDocument()
    expect(screen.queryByText('saving')).not.toBeInTheDocument()
  })

  it('does not show “unsaved” once the edit is saved', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByTestId('thread-card-T-01')

    proseEditorHost().focus()
    await user.keyboard('Edited ')
    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })

    expect(screen.queryByText('unsaved')).not.toBeInTheDocument()
  })

  it('saves the edit when the person sends the edits to the agent', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByTestId('thread-card-T-01')
    proseEditorHost().focus()
    await user.keyboard('Edited ')

    await user.click(await screen.findByRole('button', { name: 'Send my edits to the agent' }))

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
  })
})
