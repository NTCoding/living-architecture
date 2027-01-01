import type { PlanningDocumentSnapshot } from '@software-factory/planning-published-language'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderPlanningDocEditor } from './__fixtures__/planning-doc-editor-fixtures'
import { stubBox, stubWorkspaceSeat } from './__fixtures__/workspace-dom-fixtures'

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
const REVEAL_AIR = 12

function outline(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Draft outline' })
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

describe('PlanningDocEditor draft outline', () => {
  it('lists the headings of the draft in the order they are written', async () => {
    renderPlanningDocEditor(PROBLEM_DEFINITION)

    await screen.findByRole('heading', { name: 'Where it appears' })

    expect(
      within(outline())
        .getAllByRole('button')
        .map((entry) => entry.textContent),
    ).toStrictEqual(HEADING_TITLES)
  })

  it('scrolls to the heading the reader picks from the outline', async () => {
    const user = userEvent.setup()
    renderPlanningDocEditor(PROBLEM_DEFINITION)
    await screen.findByRole('heading', { name: 'Who carries it' })
    const seat = stubWorkspaceSeat(0, SEAT_HEIGHT)
    const headings = drawnHeadings()
    const middleHeading = headingAt(headings, 1)
    for (const heading of headings) {
      stubBox(heading, 0, HEADING_HEIGHT)
    }
    stubBox(middleHeading, MIDDLE_HEADING_TOP, HEADING_HEIGHT)

    await user.click(within(outline()).getByRole('button', { name: 'Who carries it' }))

    expect(seat.requests).toStrictEqual([
      { top: MIDDLE_HEADING_TOP - REVEAL_AIR, behavior: 'smooth' },
    ])
  })

  it('closes the outline when the reader presses the Outline control', async () => {
    const user = userEvent.setup()
    renderPlanningDocEditor(PROBLEM_DEFINITION)
    const control = await screen.findByRole('button', { name: 'Outline' })

    await user.click(control)

    expect(control).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('navigation', { name: 'Draft outline' })).toBeNull()
  })

  it('opens a closed outline when the reader presses the Outline control', async () => {
    const user = userEvent.setup()
    renderPlanningDocEditor(PROBLEM_DEFINITION)
    const control = await screen.findByRole('button', { name: 'Outline' })
    await user.click(control)

    await user.click(control)

    expect(control).toHaveAttribute('aria-expanded', 'true')
    expect(outline()).toBeInTheDocument()
  })

  it('offers no outline for a draft that holds no headings', async () => {
    renderPlanningDocEditor({
      ...PROBLEM_DEFINITION,
      markdown: 'A draft that is one paragraph and nothing else.',
    })

    await screen.findByText('A draft that is one paragraph and nothing else.')

    expect({
      control: screen.queryByRole('button', { name: 'Outline' }) !== null,
      outline: screen.queryByRole('navigation', { name: 'Draft outline' }) !== null,
    }).toStrictEqual({ control: false, outline: false })
  })
})
