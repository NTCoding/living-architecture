import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

const EPIC_SLUG = 'software-factory-ux'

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

async function resolveEveryThread(client: LocalFactoryClient): Promise<void> {
  const { threads } = await client.getEpicWorkspace(EPIC_SLUG)
  for (const thread of threads.filter(({ status }) => status === 'open')) {
    await client.resolveCommentThread({ epicSlug: EPIC_SLUG, threadId: thread.id })
  }
}

async function readPrd(client: LocalFactoryClient): Promise<PlanningDocumentSnapshot> {
  const { documents } = await client.getEpicWorkspace(EPIC_SLUG)
  const prd = documents.find((document) => document.docType === 'prd')
  if (prd === undefined) {
    throw new RangeError(`The epic ${EPIC_SLUG} has no PRD.`)
  }
  return prd
}

async function openPrdReadyForApproval(): Promise<LocalFactoryClient> {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  await resolveEveryThread(client)
  render(<FactoryApp client={client} initialEntries={[`/epics/${EPIC_SLUG}?doc=prd`]} />)
  await screen.findByRole('button', { name: 'APPROVE' })
  return client
}

describe('approving a stage from the page', () => {
  it('approves the document that the page shows', async () => {
    const user = userEvent.setup()
    const client = await openPrdReadyForApproval()

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'APPROVE' })).not.toBeInTheDocument()
    })
    expect((await readPrd(client)).status).toBe('approved')
  })

  it('refuses a document that changed after the page showed it', async () => {
    const user = userEvent.setup()
    const client = await openPrdReadyForApproval()
    const shown = await readPrd(client)
    await client.writeDocument({
      epicSlug: EPIC_SLUG,
      docType: 'prd',
      markdown: `${shown.markdown}\n\nA line the person never saw.\n`,
      expectedRevision: shown.revision,
    })

    await user.click(screen.getByRole('button', { name: 'APPROVE' }))

    expect(
      await screen.findByText(
        'The Product Requirements Document changed after you opened it. Read the new version, then approve it.',
      ),
    ).toBeInTheDocument()
    expect((await readPrd(client)).status).toBe('draft')
  })
})
