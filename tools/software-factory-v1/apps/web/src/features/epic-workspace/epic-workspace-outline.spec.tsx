import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class MissingOutlineEntryError extends Error {
  constructor(label: string) {
    super(`Expected ${label} to be present`)
    this.name = 'MissingOutlineEntryError'
  }
}

function draftOutline(): HTMLElement {
  const outline = screen.queryByRole('navigation', { name: 'Draft outline' })
  if (outline === null) {
    throw new MissingOutlineEntryError('the draft outline')
  }
  return outline
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('FactoryApp epic workspace draft outline', () => {
  it('lists the headings of the PRD in the crown', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('navigation', { name: 'Draft outline' })
    expect(
      within(draftOutline())
        .getAllByRole('button')
        .map((entry) => entry.textContent),
    ).toStrictEqual(['1. Overview', '2. Product Decision'])
  })

  it('scrolls the document once when the reader picks a heading', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const scrollTo = vi.spyOn(Element.prototype, 'scrollTo')
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByRole('navigation', { name: 'Draft outline' })

    await user.click(within(draftOutline()).getByRole('button', { name: '2. Product Decision' }))

    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('hides the outline when the reader presses the Outline control in the crown', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByRole('navigation', { name: 'Draft outline' })
    await user.click(screen.getByRole('button', { name: 'Outline' }))

    expect(screen.queryByRole('navigation', { name: 'Draft outline' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agent synced' })).toBeDisabled()
  })
})
