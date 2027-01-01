import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderPlanningDocEditor } from './__fixtures__/planning-doc-editor-fixtures'
import { stubBox, stubWorkspaceSeat, type TestUser } from './__fixtures__/workspace-dom-fixtures'

const OUTLINE_MARKDOWN = [
  '# DDD Expertise',
  '',
  '## Where it appears',
  '',
  'In planning sessions with the agent.',
  '',
  '## Who carries it',
  '',
  'The maintainer carries it first.',
  '',
  '## What it costs',
  '',
  'Time is lost to working out the model.',
].join('\n')

const PROBLEM_DEFINITION: PlanningDocumentSnapshot = {
  epicSlug: 'ddd-expertise',
  docType: 'problem-definition',
  title: 'DDD Expertise',
  markdown: OUTLINE_MARKDOWN,
  revision: 'revision-ddd-expertise-2',
  status: 'draft',
  updatedAt: '2026-12-04T09:00:00.000Z',
}

const HEADING_TITLES = ['Where it appears', 'Who carries it', 'What it costs']

const SEAT_HEIGHT = 600
const MIDDLE_HEADING_TOP = 700
const HEADING_HEIGHT = 30

async function openContents(user: TestUser): Promise<HTMLElement> {
  await user.click(await screen.findByRole('button', { name: 'Contents' }))
  return screen.getByRole('navigation', { name: 'Contents of the document' })
}

class MissingDraftHeadingError extends Error {
  constructor(label: string) {
    super(`Expected ${label} to be present`)
    this.name = 'MissingDraftHeadingError'
  }
}

function drawnHeadings(): readonly HTMLElement[] {
  return [...document.querySelectorAll('.ProseMirror h1, .ProseMirror h2, .ProseMirror h3')].map(
    (heading) => {
      if (!(heading instanceof HTMLElement)) {
        throw new MissingDraftHeadingError('every drawn heading to be an element')
      }
      return heading
    },
  )
}

function headingAt(headings: readonly HTMLElement[], index: number): HTMLElement {
  const heading = headings[index]
  if (heading === undefined) {
    throw new MissingDraftHeadingError(`a drawn heading at position ${String(index)}`)
  }
  return heading
}

describe('PlanningDocEditor without text', () => {
  it('says that the document is empty', async () => {
    renderPlanningDocEditor({ ...PROBLEM_DEFINITION, markdown: '' })

    expect(await screen.findByText('This document is empty.')).toBeVisible()
  })

  it('says nothing about a document that has text', async () => {
    renderPlanningDocEditor(PROBLEM_DEFINITION)

    await screen.findByText('The maintainer carries it first.')

    expect(screen.queryByText('This document is empty.')).not.toBeInTheDocument()
  })
})

describe('PlanningDocEditor contents', () => {
  it('lists the headings of the document in the order they are written', async () => {
    renderPlanningDocEditor(PROBLEM_DEFINITION)

    const contents = await openContents(userEvent.setup())

    expect(
      within(contents)
        .getAllByRole('button')
        .map((entry) => entry.textContent),
    ).toStrictEqual(HEADING_TITLES)
  })

  it('keeps the contents closed until the person opens them', async () => {
    renderPlanningDocEditor(PROBLEM_DEFINITION)

    expect(await screen.findByRole('button', { name: 'Contents' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByRole('navigation', { name: 'Contents of the document' })).toBeNull()
  })

  it('scrolls to the heading that the person picks and closes the contents', async () => {
    const user = userEvent.setup()
    renderPlanningDocEditor(PROBLEM_DEFINITION)
    const contents = await openContents(user)
    const seat = stubWorkspaceSeat(0, SEAT_HEIGHT)
    const headings = drawnHeadings()
    const middleHeading = headingAt(headings, 1)
    for (const heading of headings) {
      stubBox(heading, 0, HEADING_HEIGHT)
    }
    stubBox(middleHeading, MIDDLE_HEADING_TOP, HEADING_HEIGHT)

    await user.click(within(contents).getByRole('button', { name: 'Who carries it' }))

    expect(seat.requests).toStrictEqual([{ top: MIDDLE_HEADING_TOP, behavior: 'smooth' }])
    expect(contents).not.toBeInTheDocument()
  })

  it('closes the contents when the person presses Contents again', async () => {
    const user = userEvent.setup()
    renderPlanningDocEditor(PROBLEM_DEFINITION)
    const contents = await openContents(user)

    await user.click(screen.getByRole('button', { name: 'Contents' }))

    expect(contents).not.toBeInTheDocument()
  })

  it.each([
    { length: 'no headings', markdown: 'Only one paragraph.' },
    { length: '2 headings', markdown: '## Scope\n\nOnly one paragraph.\n\n## Risks' },
  ])('offers no contents for a document that has $length', async ({ markdown }) => {
    renderPlanningDocEditor({ ...PROBLEM_DEFINITION, markdown })

    await screen.findByText('Only one paragraph.')

    expect(screen.queryByRole('button', { name: 'Contents' })).not.toBeInTheDocument()
  })
})
