import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { PlanningBoardCardView } from './planning-board-card-view'

const EPIC: EpicSummary = {
  slug: 'factory-ux',
  code: 'EP-15',
  title: 'Factory UX',
  summary: 'Workspace.',
  stage: 'prd',
  archiveState: 'active',
  openThreadCount: 2,
  unreadAgentEditCount: 1,
  activeDocType: 'prd',
  githubIssueNumbers: [501],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

describe('PlanningBoardCardView', () => {
  it('is in one of the stages that contain the stage of the epic', () => {
    expect(PlanningBoardCardView.fromEpic(EPIC).isInOneOf(['prd', 'architecture'])).toBe(true)
  })

  it('is in none of the stages that leave out the stage of the epic', () => {
    expect(PlanningBoardCardView.fromEpic(EPIC).isInOneOf(['architecture'])).toBe(false)
  })

  it('contains the open threads with the unread agent edits of the epic', () => {
    expect(PlanningBoardCardView.fromEpic(EPIC).toSnapshot()).toStrictEqual({
      slug: 'factory-ux',
      code: 'EP-15',
      title: 'Factory UX',
      summary: 'Workspace.',
      stage: 'prd',
      openThreadCount: 2,
      unreadAgentEditCount: 1,
      updatedAt: '2026-11-28T10:00:00.000Z',
    })
  })

  it('contains what the stage needs from the person', () => {
    const card = PlanningBoardCardView.fromEpic({ ...EPIC, phase: { status: 'drafting' } })

    expect(card.toSnapshot().request).toBe('review')
  })
})
