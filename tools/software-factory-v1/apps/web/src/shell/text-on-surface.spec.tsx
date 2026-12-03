import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LocalFactoryClient } from '../runtime/local-factory-client'
import { FactoryApp } from './app'

// A surface is a box that paints itself onto the drafting canvas: one of the design system's
// surface classes, an element with its own background at rest, or an element with a full border.
// Every word has to sit inside one of these before its ancestry reaches the page background.
const SURFACE_CLASSES: ReadonlySet<string> = new Set([
  'cad-glass-panel',
  'cad-card',
  'cad-paper-surface',
  'cad-paper-bar',
  'cad-cmd-bar',
  'cad-ruler',
  'cad-callout-halo',
  'cad-callout-core',
  'cad-callout-datum-bar',
  'cad-read-crown-sheet',
  'cad-read-crown-head',
  'cad-read-crown-q-shell',
  'cad-read-crown-answer',
])

const NON_PAINTING_BACKGROUNDS: readonly string[] = ['bg-clip-', 'bg-none', 'bg-transparent']

const PAGE_BACKGROUND_CLASSES: ReadonlySet<string> = new Set(['cad-stage'])

const PAGE_BACKGROUND_TAGS: ReadonlySet<string> = new Set(['MAIN', 'BODY'])

const NOT_RENDERED_TAGS: ReadonlySet<string> = new Set(['SCRIPT', 'STYLE', 'TEMPLATE'])

const MAX_REPORTED_ANCESTORS = 3

class MissingStageError extends Error {
  constructor() {
    super('the drafting stage was not rendered')
    this.name = 'MissingStageError'
  }
}

interface TextOnBackground {
  readonly text: string
  readonly ancestry: string
}

function isBackgroundClass(className: string): boolean {
  return (
    className.startsWith('bg-') &&
    !NON_PAINTING_BACKGROUNDS.some((prefix) => className.startsWith(prefix))
  )
}

function isFullBorderClass(className: string): boolean {
  return className === 'border' || className === 'border-2'
}

function paintsSurface(element: Element): boolean {
  return [...element.classList].some(
    (className) =>
      SURFACE_CLASSES.has(className) ||
      (!className.includes(':') && (isBackgroundClass(className) || isFullBorderClass(className))),
  )
}

function isPageBackground(element: Element): boolean {
  return (
    PAGE_BACKGROUND_TAGS.has(element.tagName) ||
    [...element.classList].some((className) => PAGE_BACKGROUND_CLASSES.has(className))
  )
}

function hidesContent(element: Element): boolean {
  return (
    element.getAttribute('aria-hidden') === 'true' ||
    element.classList.contains('sr-only') ||
    element.classList.contains('hidden')
  )
}

function ancestorChain(element: Element | null): readonly Element[] {
  if (element === null) {
    return []
  }
  return [element, ...ancestorChain(element.parentElement)]
}

function collectTextNodes(node: Node): readonly Text[] {
  if (node instanceof Text) {
    return [node]
  }
  return [...node.childNodes].flatMap((child) => collectTextNodes(child))
}

function isRendered(textNode: Text): boolean {
  if (textNode.data.trim().length === 0) {
    return false
  }
  return ancestorChain(textNode.parentElement).every(
    (element) => !NOT_RENDERED_TAGS.has(element.tagName) && !hidesContent(element),
  )
}

function describeAncestry(ancestry: readonly Element[]): string {
  return ancestry
    .slice(0, MAX_REPORTED_ANCESTORS)
    .map((element) => {
      const classes = [...element.classList].join(' ')
      return classes.length === 0
        ? element.tagName.toLowerCase()
        : `${element.tagName.toLowerCase()}.${classes}`
    })
    .join(' < ')
}

function resolveTextOnBackground(textNode: Text): TextOnBackground | undefined {
  const ancestry = ancestorChain(textNode.parentElement)
  const pageBackgroundIndex = ancestry.findIndex(isPageBackground)
  if (pageBackgroundIndex === -1) {
    return undefined
  }
  const surfaceIndex = ancestry.findIndex(paintsSurface)
  if (surfaceIndex !== -1 && surfaceIndex < pageBackgroundIndex) {
    return undefined
  }
  return { text: textNode.data.trim(), ancestry: describeAncestry(ancestry) }
}

function findTextOnBackground(screenRoot: Element): readonly TextOnBackground[] {
  return collectTextNodes(screenRoot)
    .filter(isRendered)
    .map(resolveTextOnBackground)
    .filter((violation) => violation !== undefined)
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

function renderScreen(entries: readonly string[]): void {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  render(<FactoryApp client={client} initialEntries={[...entries]} />)
}

function violationsOnStage(): readonly TextOnBackground[] {
  const stage = document.querySelector('.cad-stage')
  if (stage === null) {
    throw new MissingStageError()
  }
  return findTextOnBackground(stage)
}

describe('every word in the factory screens sits on a surface', () => {
  it('keeps the All Epics board words on surfaces', async () => {
    renderScreen(['/'])
    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()

    expect(violationsOnStage()).toStrictEqual([])
  })

  it('keeps the Planning board words on surfaces', async () => {
    renderScreen(['/planning'])
    expect(await screen.findByText('Discovery')).toBeInTheDocument()

    expect(violationsOnStage()).toStrictEqual([])
  })

  it('keeps the In Progress board words on surfaces', async () => {
    renderScreen(['/in-progress'])
    expect(await screen.findByRole('heading', { name: 'In Progress' })).toBeInTheDocument()

    expect(violationsOnStage()).toStrictEqual([])
  })

  it('keeps the Shipped Archive words on surfaces', async () => {
    renderScreen(['/shipped'])
    expect(await screen.findByText(/Phase 12/)).toBeInTheDocument()

    expect(violationsOnStage()).toStrictEqual([])
  })

  it('keeps the Director Inbox words on surfaces', async () => {
    renderScreen(['/inbox'])
    expect(await screen.findByRole('heading', { name: 'Items Waiting on You' })).toBeInTheDocument()

    expect(violationsOnStage()).toStrictEqual([])
  })

  it('keeps the Epic Workspace words on surfaces', async () => {
    renderScreen(['/epics/software-factory-ux'])
    expect(await screen.findByRole('heading', { name: 'Software Factory UX' })).toBeInTheDocument()

    expect(violationsOnStage()).toStrictEqual([])
  })

  it('keeps the Run Details words on surfaces', async () => {
    renderScreen(['/in-progress/run-409'])
    expect(await screen.findByTestId('run-details-409')).toBeInTheDocument()

    expect(violationsOnStage()).toStrictEqual([])
  })

  it('keeps the Design System Workbench words on surfaces', async () => {
    renderScreen(['/__design-system'])
    expect(
      await screen.findByRole('heading', { name: 'Living CAD Component Workbench' }),
    ).toBeInTheDocument()

    expect(violationsOnStage()).toStrictEqual([])
  })
})
