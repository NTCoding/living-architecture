import { EpicRepository, WritePlanningDocument } from '@software-factory/planning-use-cases'
import { describe, expect, it } from 'vitest'
import {
  EPIC_SLUG,
  followedUpQuestions,
  openedQuestions,
  pendingStageWorkIn,
  seedStage,
  STAGE_DIRECTORY,
  unansweredQuestions,
  workspaceOf,
} from './__fixtures__/seeded-stage'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import { pendingStageWorkOf } from './stage-work'

describe('pendingStageWorkOf', () => {
  it('returns the opening round for a stage that has asked no questions', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [])

    expect((await pendingStageWorkIn(seeded)).move).toBe('opening round')
  })

  it('returns the follow-up round for a stage whose opening round is answered', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [openedQuestions()])

    expect((await pendingStageWorkIn(seeded)).move).toBe('follow-up round')
  })

  it('returns the draft for a stage whose follow-up round is answered', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()])

    expect((await pendingStageWorkIn(seeded)).move).toBe('draft')
  })

  it('returns undefined while the person has questions to answer', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [unansweredQuestions()])

    expect(
      pendingStageWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: await workspaceOf(seeded),
        stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
        paths: [],
      }),
    ).toBeUndefined()
  })

  it('returns undefined for a stage whose document is written', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()])
    const pending = await pendingStageWorkIn(seeded)
    await new WritePlanningDocument(new EpicRepository(seeded.storage)).execute({
      epicSlug: EPIC_SLUG,
      docType: STAGE_DIRECTORY,
      markdown: '# Problem Definition: Stage Work Check\n\nNothing waits.\n',
      expectedRevision: pending.working.document.revision,
      status: 'draft',
      nowIso: '2026-12-04T09:06:00.000Z',
    })

    expect(
      pendingStageWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: await workspaceOf(seeded),
        stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
        paths: [],
      }),
    ).toBeUndefined()
  })
})
