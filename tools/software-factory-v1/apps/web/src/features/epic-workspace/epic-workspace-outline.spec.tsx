import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { proseEditorHost } from './__fixtures__/prose-editor-selection'

const DELIVERY_PLAN = '/epics/software-factory-ux?stage=delivery-planning'

async function openContentsOfDeliveryPlan(user: UserEvent): Promise<HTMLElement> {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  render(<FactoryApp client={client} initialEntries={[DELIVERY_PLAN]} />)
  await user.click(await screen.findByRole('button', { name: 'Contents' }))
  return screen.getByRole('navigation', { name: 'Contents of the document' })
}

function headingsOfDocument(): readonly (string | null)[] {
  return within(proseEditorHost())
    .getAllByRole('heading')
    .map((heading) => heading.textContent)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('FactoryApp epic workspace contents of a document', () => {
  it('lists the headings of the delivery plan', async () => {
    const contents = await openContentsOfDeliveryPlan(userEvent.setup())

    expect(
      within(contents)
        .getAllByRole('button')
        .map((entry) => entry.textContent),
    ).toStrictEqual(headingsOfDocument())
  })

  it('scrolls the document once when the person picks a heading', async () => {
    const user = userEvent.setup()
    const scrollTo = vi.spyOn(Element.prototype, 'scrollTo')
    const contents = await openContentsOfDeliveryPlan(user)

    await user.click(within(contents).getByRole('button', { name: /^M2: / }))

    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('hides the contents when the person presses Contents again', async () => {
    const user = userEvent.setup()
    const contents = await openContentsOfDeliveryPlan(user)

    await user.click(screen.getByRole('button', { name: 'Contents' }))

    expect(contents).not.toBeInTheDocument()
  })
})
