import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../runtime/__fixtures__/memory-storage'
import { epicSlugInPath, lastOpenedEpicIn, lastOpenedEpicMemoryIn } from './last-opened-epic'

describe('lastOpenedEpicMemoryIn', () => {
  it('remembers the epic that was opened last, also after the page loads again', () => {
    const storage = createMemoryStorage()
    lastOpenedEpicMemoryIn(storage).remember('epic-a')
    lastOpenedEpicMemoryIn(storage).remember('epic-b')

    expect(lastOpenedEpicMemoryIn(storage).read()).toBe('epic-b')
  })

  it('remembers nothing before an epic is opened', () => {
    expect(lastOpenedEpicMemoryIn(createMemoryStorage()).read()).toBeUndefined()
  })
})

describe('epicSlugInPath', () => {
  it.each([
    { pathname: '/epics/eclair-filters', slug: 'eclair-filters' },
    { pathname: '/epics/%C3%A9clair', slug: 'éclair' },
    { pathname: '/planning', slug: undefined },
    { pathname: '/', slug: undefined },
  ])('reads $slug from $pathname', ({ pathname, slug }) => {
    expect(epicSlugInPath(pathname)).toBe(slug)
  })
})

describe('lastOpenedEpicIn', () => {
  const epics = [
    { slug: 'epic-a', title: 'Epic A' },
    { slug: 'epic-b', title: 'Epic B' },
  ]

  it('finds the epic that was opened last', () => {
    expect(lastOpenedEpicIn(epics, 'epic-b')).toStrictEqual({ slug: 'epic-b', title: 'Epic B' })
  })

  it.each([
    { situation: 'the epic left the board', lastOpenedSlug: 'epic-c' },
    { situation: 'no epic was opened yet', lastOpenedSlug: undefined },
  ])('finds no epic when $situation', ({ lastOpenedSlug }) => {
    expect(lastOpenedEpicIn(epics, lastOpenedSlug)).toBeUndefined()
  })
})
