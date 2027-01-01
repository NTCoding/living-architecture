import type { AllEpicsCard } from '@software-factory/kanban-boards-published-language'
import { describe, expect, it } from 'vitest'
import { epicTitleOf, epicTitlesOn } from './epic-titles'

function epic(slug: string, title: string): AllEpicsCard {
  return {
    slug,
    title,
    code: 'EP-01',
    summary: 'Summary',
    column: 'planning',
    stage: 'prd',
    openThreadCount: 0,
    mergedTicketCount: 0,
    totalTicketCount: 0,
    activeRunCount: 0,
    waitingTicketCount: 0,
    updatedAt: '2026-11-29T09:00:00.000Z',
  }
}

describe('epicTitlesOn', () => {
  it('knows the title of every epic in the three columns', () => {
    const titles = epicTitlesOn({
      planning: [epic('a', 'Epic A')],
      backlog: [epic('b', 'Epic B')],
      inProgress: [epic('c', 'Epic C')],
    })

    expect([...titles]).toStrictEqual([
      ['a', 'Epic A'],
      ['b', 'Epic B'],
      ['c', 'Epic C'],
    ])
  })
})

describe('epicTitleOf', () => {
  it('uses the title on the board', () => {
    expect(epicTitleOf(new Map([['eclair-filters', 'Éclair Filters']]), 'eclair-filters')).toBe(
      'Éclair Filters',
    )
  })

  it('reads the title from the slug when the epic is on no board', () => {
    expect(epicTitleOf(new Map(), 'phase-12-connection-detection')).toBe(
      'Phase 12 connection detection',
    )
  })
})
