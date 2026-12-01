import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CommentSurfacesMockupsPage } from './comment-surfaces-mockups-page'

const DOCUMENT_SECTIONS = [
  '1. Who has the problem',
  '2. What is the problem',
  '3. Where and when it happens',
]

interface StudyExpectation {
  readonly ordinal: string
  readonly name: string
  readonly surface: string
  readonly serialMarker: string
}

const STUDIES: readonly StudyExpectation[] = [
  {
    ordinal: '01',
    name: 'Machined Aluminium Rail',
    surface: 'machined-rail-slot',
    serialMarker: 'data-passage-tick',
  },
  {
    ordinal: '02',
    name: 'Blueprint Vellum Strip',
    surface: 'vellum-strip',
    serialMarker: 'data-registration-cross',
  },
]

const SURFACE_PARTS = ['message', 'quote', 'status', 'reply-meta'] as const

const SLOT_ORDER = ['C-02', 'C-01']

function studyPanel(ordinal: string, name: string): HTMLElement {
  return screen.getByRole('article', { name: `Option ${ordinal} ${name}` })
}

function studyPanels(): readonly HTMLElement[] {
  return STUDIES.map((study) => studyPanel(study.ordinal, study.name))
}

function panelSurfaces(panel: HTMLElement, surfaceName: string): readonly Element[] {
  return [...panel.querySelectorAll(`[data-comment-surface="${surfaceName}"]`)]
}

function activeAnchors(panel: HTMLElement, surfaceName: string): readonly (string | null)[] {
  return panelSurfaces(panel, surfaceName)
    .filter((surface) => surface.getAttribute('data-comment-active') === 'true')
    .map((surface) => surface.getAttribute('data-comment-anchor'))
}

describe('comment surface studies', () => {
  it('shows two numbered studies, each over the same problem-definition document', () => {
    render(<CommentSurfacesMockupsPage />)

    expect(screen.getByRole('region', { name: 'Comment surface studies' })).toBeInTheDocument()

    const panels = studyPanels()

    expect(panels.map((panel) => panel.getAttribute('aria-label'))).toStrictEqual(
      STUDIES.map((study) => `Option ${study.ordinal} ${study.name}`),
    )
    expect(
      panels.flatMap((panel) =>
        DOCUMENT_SECTIONS.filter(
          (section) => within(panel).queryByRole('heading', { name: section }) === null,
        ),
      ),
    ).toStrictEqual([])
  })

  it('sets every comment on its own surface with the serial, the message, the quote, the status and the reply meta', () => {
    render(<CommentSurfacesMockupsPage />)

    const surfaces = STUDIES.map((study) =>
      panelSurfaces(studyPanel(study.ordinal, study.name), study.surface),
    )

    expect(surfaces.map((studySurfaces) => studySurfaces.length)).toStrictEqual([2, 2])
    expect(
      surfaces.map((studySurfaces) =>
        studySurfaces.map((surface) => ({
          anchor: surface.getAttribute('data-comment-anchor'),
          missing: SURFACE_PARTS.filter(
            (part) => surface.querySelector(`[data-comment-${part}]`) === null,
          ),
        })),
      ),
    ).toStrictEqual([
      SLOT_ORDER.map((anchor) => ({ anchor, missing: [] })),
      SLOT_ORDER.map((anchor) => ({ anchor, missing: [] })),
    ])
  })

  it('stamps both comment serials on the passage and on the surface', () => {
    render(<CommentSurfacesMockupsPage />)

    expect(
      STUDIES.map((study) =>
        [...studyPanel(study.ordinal, study.name).querySelectorAll(`[${study.serialMarker}]`)].map(
          (mark) => mark.getAttribute(study.serialMarker),
        ),
      ),
    ).toStrictEqual([SLOT_ORDER, SLOT_ORDER])
    expect(
      STUDIES.filter((study) => {
        const panel = studyPanel(study.ordinal, study.name)
        return !SLOT_ORDER.every((serial) => within(panel).queryAllByText(serial).length > 0)
      }).map((study) => study.name),
    ).toStrictEqual([])
  })

  it('moves the active slot when a surface serial is pressed', async () => {
    const user = userEvent.setup()
    render(<CommentSurfacesMockupsPage />)

    const railPanel = studyPanel('01', 'Machined Aluminium Rail')

    expect(activeAnchors(railPanel, 'machined-rail-slot')).toStrictEqual(['C-01'])

    await user.click(within(railPanel).getByRole('button', { name: 'Focus comment C-02' }))

    expect(activeAnchors(railPanel, 'machined-rail-slot')).toStrictEqual(['C-02'])
  })

  it('moves the active strip when a passage is selected in the document', async () => {
    const user = userEvent.setup()
    render(<CommentSurfacesMockupsPage />)

    const vellumPanel = studyPanel('02', 'Blueprint Vellum Strip')
    const passage = within(vellumPanel).getByText(
      (_, element) => element?.getAttribute('data-passage-anchor') === 'C-02',
    )

    await user.click(passage)

    expect(activeAnchors(vellumPanel, 'vellum-strip')).toStrictEqual(['C-02'])
  })
})
