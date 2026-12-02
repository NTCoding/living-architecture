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
  it('waits for you to press it after an edit, and never turns itself green when the autosave runs', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const writeDocument = vi.spyOn(client, 'writeDocument')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('button', { name: 'The agent has read this page' })

    proseEditorHost().focus()
    await user.keyboard('{Enter}')

    const notify = await screen.findByRole('button', { name: 'Notify the agent' })

    await waitFor(() => {
      expect(writeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ epicSlug: 'software-factory-ux', docType: 'prd' }),
      )
    })
    expect(await screen.findByRole('button', { name: 'Notify the agent' })).toBe(notify)

    await user.click(notify)

    expect(
      await screen.findByRole('button', { name: 'The agent has read this page' }),
    ).toBeInTheDocument()
  })
})
