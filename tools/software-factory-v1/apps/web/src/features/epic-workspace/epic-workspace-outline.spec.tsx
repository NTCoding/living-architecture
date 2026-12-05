import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class MissingOutlineEntryError extends Error {
  constructor(label: string) {
    super(`Expected ${label} to be present`)
    this.name = 'MissingOutlineEntryError'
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

function draftOutline(): HTMLElement {
  const outline = screen.queryByRole('navigation', { name: 'Draft outline' })
  if (outline === null) {
    throw new MissingOutlineEntryError('the draft outline')
  }
  return outline
}

describe('FactoryApp epic workspace draft outline', () => {
  it('names the PRD headings in the crown and reveals the one a reader picks', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const scrollTo = vi.spyOn(Element.prototype, 'scrollTo')

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('navigation', { name: 'Draft outline' })
    const entries = within(draftOutline())
      .getAllByRole('button')
      .map((entry) => entry.textContent)

    await user.click(within(draftOutline()).getByRole('button', { name: '2. Product Decision' }))

    expect({ entries, reveals: scrollTo.mock.calls.length }).toStrictEqual({
      entries: ['1. Overview', '2. Product Decision'],
      reveals: 1,
    })
    scrollTo.mockRestore()
  })

  it('folds the outline away from the crown control the page keeps beside the sync control', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('navigation', { name: 'Draft outline' })
    await user.click(screen.getByRole('button', { name: 'Outline' }))

    expect(screen.queryByRole('navigation', { name: 'Draft outline' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agent synced' })).toBeDisabled()
  })
})
