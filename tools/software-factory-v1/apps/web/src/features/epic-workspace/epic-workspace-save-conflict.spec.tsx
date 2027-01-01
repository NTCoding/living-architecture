import { render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { proseEditorHost } from './__fixtures__/prose-editor-selection'

const CONFLICT_SENTENCE = 'Somebody else saved this document while you were editing it.'

async function editDocumentSomebodyElseSaved(user: UserEvent): Promise<LocalFactoryClient> {
  const storage = createMemoryStorage()
  const client = new LocalFactoryClient({ storage })
  render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
  await screen.findByRole('heading', { name: 'Software Factory UX' })

  const otherClient = new LocalFactoryClient({ storage })
  const latest = await otherClient.readPlanningDocument('software-factory-ux', 'prd')
  await otherClient.writeDocument({
    epicSlug: 'software-factory-ux',
    docType: 'prd',
    markdown: `${latest.markdown}\n\nExternal concurrent update.`,
    expectedRevision: latest.revision,
  })

  proseEditorHost().focus()
  await user.keyboard('Edited ')
  return client
}

describe('FactoryApp editing a document somebody else saved', () => {
  it('says somebody else saved the document', async () => {
    const user = userEvent.setup()

    await editDocumentSomebodyElseSaved(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(CONFLICT_SENTENCE)
    expect(screen.queryByText('conflict')).not.toBeInTheDocument()
  })

  it('does not send the draft from the sync control while the revisions disagree', async () => {
    const user = userEvent.setup()
    const client = await editDocumentSomebodyElseSaved(user)
    await screen.findByRole('alert')
    const writeDocument = vi.spyOn(client, 'writeDocument')

    await user.click(screen.getByRole('button', { name: 'Desynced · Notify agent' }))

    expect(writeDocument).not.toHaveBeenCalled()
  })

  it('shows the other person’s version when the reader presses Reload Latest', async () => {
    const user = userEvent.setup()
    await editDocumentSomebodyElseSaved(user)
    await screen.findByRole('alert')

    await user.click(screen.getByRole('button', { name: 'Reload Latest' }))

    expect(await screen.findByText(/External concurrent update/)).toBeInTheDocument()
  })

  it('copies the refused draft when the reader presses Copy Your Draft', async () => {
    const user = userEvent.setup()
    await editDocumentSomebodyElseSaved(user)
    await screen.findByRole('alert')

    await user.click(screen.getByRole('button', { name: 'Copy Your Draft' }))

    expect(await navigator.clipboard.readText()).toContain('Edited ')
  })
})
