import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class MissingProseEditorError extends Error {
  constructor() {
    super('Expected the prose editor host to be present')
    this.name = 'MissingProseEditorError'
  }
}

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

function proseEditorHost(): HTMLElement {
  const host = document.querySelector('.ProseMirror')
  if (host instanceof HTMLElement) {
    return host
  }
  throw new MissingProseEditorError()
}

describe('epic workspace sync control', () => {
  it('moves from synced to desynced on edit and stays desynced after autosave', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(await screen.findByRole('button', { name: 'Agent synced' })).toBeDisabled()

    proseEditorHost().focus()
    await user.keyboard('{Enter}')

    expect(await screen.findByRole('button', { name: 'Desynced · Notify agent' })).toBeEnabled()

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
    expect(await screen.findByRole('button', { name: 'Desynced · Notify agent' })).toBeEnabled()
  })

  it('records agent-notified when the desynced control is pressed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const notifyAgent = vi.spyOn(client, 'notifyAgent')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('button', { name: 'Agent synced' })
    proseEditorHost().focus()
    await user.keyboard('{Enter}')

    await user.click(await screen.findByRole('button', { name: 'Desynced · Notify agent' }))

    await waitFor(() => {
      expect(notifyAgent).toHaveBeenCalledWith({ epicSlug: 'software-factory-ux', stage: 'prd' })
    })
    expect(await screen.findByRole('button', { name: 'Agent notified' })).toBeDisabled()
  })
})
