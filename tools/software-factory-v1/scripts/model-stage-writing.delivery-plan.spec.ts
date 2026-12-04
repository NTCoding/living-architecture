import { describe, expect, it } from 'vitest'
import {
  StageAcceptanceLineIsFirstPerson,
  StageDeliveryPlanIsTheAnswers,
  StageDraftCitesMissingPath,
  StageDraftIsTheAnswers,
  UnreadableStageDeliveryPlan,
  UnreadableStageDraft,
} from './stage-draft-acceptance'
import { StageWithoutObjectives, modelStageWriting, stageDraftPrompt } from './model-stage-writing'
import {
  DELIVERY_PLAN,
  FOUR_ANSWERS_SENT,
  PROBLEM_DRAFT,
  REPOSITORY_PATHS,
  answeringWith,
  deliveryPlanBriefing,
  problemDefinitionDraftBriefing,
  writingWith,
} from './stage-draft-fixtures'

describe('modelStageWriting, its stage draft', () => {
  it('asks the model for the delivery plan from the answers and keeps the markdown it wrote', async () => {
    const askedPrompts: string[] = []
    const answering: StageQuestionAnswering = {
      answer: async (prompt) => {
        askedPrompts.push(prompt)
        return { draft: DELIVERY_PLAN }
      },
    }

    const plan = await modelStageWriting(answering, REPOSITORY_PATHS).stageDraft(
      deliveryPlanBriefing(),
    )

    expect(askedPrompts).toStrictEqual([stageDraftPrompt(deliveryPlanBriefing())])
    expect(plan).toBe(DELIVERY_PLAN)
  })

  it('writes a non-delivery stage draft from the answers and requires section structure', async () => {
    const askedPrompts: string[] = []
    const answering: StageQuestionAnswering = {
      answer: async (prompt) => {
        askedPrompts.push(prompt)
        return { draft: PROBLEM_DRAFT }
      },
    }

    const draft = await modelStageWriting(answering, REPOSITORY_PATHS).stageDraft(
      problemDefinitionDraftBriefing(),
    )

    expect(askedPrompts).toStrictEqual([stageDraftPrompt(problemDefinitionDraftBriefing())])
    expect(draft).toBe(PROBLEM_DRAFT)
  })

  it('refuses a non-delivery answer that carries no draft at all', async () => {
    await expect(
      writingWith({ questions: [] }).stageDraft(problemDefinitionDraftBriefing()),
    ).rejects.toThrow(UnreadableStageDraft)
  })

  it('refuses a non-delivery reply without structured section headings', async () => {
    await expect(
      writingWith({ draft: 'Just one paragraph.' }).stageDraft(problemDefinitionDraftBriefing()),
    ).rejects.toThrow(UnreadableStageDraft)
  })

  it('refuses a draft that is the answers under the questions the person was asked', async () => {
    const answersUnderTheirQuestions = [
      '# A board nobody can read',
      '',
      '## Who opens the board first?',
      '',
      'The maintainer, and nobody else.',
      '',
      '## What goes wrong there?',
      '',
      'Nothing says which epic waits on me, so I open every one.',
      '',
    ].join('\n')

    await expect(
      writingWith({ draft: answersUnderTheirQuestions }).stageDraft(
        problemDefinitionDraftBriefing(),
      ),
    ).rejects.toThrow(StageDraftIsTheAnswers)
  })

  it('refuses the same answers under the questions with the label a model adds to them', async () => {
    const labelledQuestions = [
      '# A board nobody can read',
      '',
      '## Q1: Who opens the board first',
      '',
      'The maintainer, and nobody else.',
      '',
      '### Question 2 — What goes wrong there',
      '',
      'Nothing says which epic waits on me, so I open every one.',
      '',
    ].join('\n')

    await expect(
      writingWith({ draft: labelledQuestions }).stageDraft(problemDefinitionDraftBriefing()),
    ).rejects.toThrow(StageDraftIsTheAnswers)
  })

  it('refuses a draft that keeps one heading of its own and the rest of the answers under their questions', async () => {
    const overviewOverTheirQuestions = [
      '# A board nobody can read',
      '',
      '## Overview',
      '',
      'The board shows every epic at once, so the one that needs work is lost.',
      '',
      '## Who opens the board first?',
      '',
      'The maintainer, and nobody else.',
      '',
      '## What goes wrong there?',
      '',
      'Nothing says which epic waits on me, so I open every one.',
      '',
      '## When is the board opened?',
      '',
      'Every morning, before the stand-up.',
      '',
      '## What would help most?',
      '',
      'A mark on the epic that waits on somebody.',
      '',
    ].join('\n')

    await expect(
      writingWith({ draft: overviewOverTheirQuestions }).stageDraft({
        ...problemDefinitionDraftBriefing(),
        answeredQuestions: FOUR_ANSWERS_SENT,
      }),
    ).rejects.toThrow(StageDraftIsTheAnswers)
  })

  it('keeps a document whose headings are its own and whose bodies are its own words', async () => {
    const settledSubject = [
      '# A board nobody can read',
      '',
      '## Affected maintainer',
      '',
      'One person runs this repository, so every epic they cannot read is a day lost.',
      '',
      '## The cost of an unread board',
      '',
      'Every epic is opened in turn, because nothing marks the one that is waiting.',
      '',
    ].join('\n')

    const draft = await writingWith({ draft: settledSubject }).stageDraft(
      problemDefinitionDraftBriefing(),
    )

    expect(draft).toBe(settledSubject)
  })

  it('refuses a draft that cites a record the repository does not have, and quotes the line', async () => {
    const citedRecord = 'project-memory/ideas/design-stage-waiting-visibility/'
    const citingDraft = [
      '# A board nobody can read',
      '',
      '## Deferred work',
      '',
      `Deferred work is recorded at \`${citedRecord}\` and none of it lands in this epic.`,
      '',
    ].join('\n')

    const refusal = modelStageWriting(answeringWith({ draft: citingDraft }), {
      pathExists: (repositoryPath) => repositoryPath !== citedRecord,
    }).stageDraft(problemDefinitionDraftBriefing())

    await expect(refusal).rejects.toThrow(StageDraftCitesMissingPath)
    await expect(refusal).rejects.toThrow(citedRecord)
    await expect(refusal).rejects.toThrow(
      'The line reads: Deferred work is recorded at `project-memory/ideas/design-stage-waiting-visibility/` and none of it lands in this epic.',
    )
  })

  it('keeps a draft that cites a record the repository does have', async () => {
    const citedRecord = 'docs/architecture/adr/ADR-002-on-a-board-nobody-can-read.md'
    const citingDraft = [
      '# A board nobody can read',
      '',
      '## Deferred work',
      '',
      `Deferred work is recorded at \`${citedRecord}\`.`,
      '',
    ].join('\n')

    const draft = await modelStageWriting(answeringWith({ draft: citingDraft }), {
      pathExists: (repositoryPath) => repositoryPath === citedRecord,
    }).stageDraft(problemDefinitionDraftBriefing())

    expect(draft).toBe(citingDraft)
  })

  it("refuses a plan whose acceptance line is the person's own sentence, naming the deliverable", async () => {
    const firstPersonPlan = [
      '# A board nobody can read',
      '',
      '### M1: The waiting state on the epic',
      '',
      '#### D1.1: Read the waiting state',
      '',
      '- Acceptance criteria:',
      '  - Do not plan on two of us every morning.',
      '',
    ].join('\n')

    const refusal = writingWith({ draft: firstPersonPlan }).stageDraft(deliveryPlanBriefing())

    await expect(refusal).rejects.toThrow(StageAcceptanceLineIsFirstPerson)
    await expect(refusal).rejects.toThrow('D1.1: Read the waiting state')
    await expect(refusal).rejects.toThrow('Do not plan on two of us every morning.')
  })

  it('keeps a plan whose acceptance lines are conditions someone could check', async () => {
    const conditionPlan = [
      '# A board nobody can read',
      '',
      '### M1: The waiting state on the epic',
      '',
      '#### D1.1: Read the waiting state',
      '',
      '- Acceptance criteria:',
      '  - Two people are not planned for every morning.',
      '',
    ].join('\n')

    const plan = await writingWith({ draft: conditionPlan }).stageDraft(deliveryPlanBriefing())

    expect(plan).toBe(conditionPlan)
  })

  it("refuses a plan whose acceptance line is one of the person's answers, naming the answer", async () => {
    const copiedAnswerPlan = [
      '# A board nobody can read',
      '',
      '### M1: The waiting state on the epic',
      '',
      '#### D1.1: Read the waiting state',
      '',
      '- Acceptance criteria:',
      '  - The maintainer, and nobody else.',
      '',
    ].join('\n')

    const refusal = writingWith({ draft: copiedAnswerPlan }).stageDraft(deliveryPlanBriefing())

    await expect(refusal).rejects.toThrow(StageDeliveryPlanIsTheAnswers)
    await expect(refusal).rejects.toThrow('acceptance line "The maintainer, and nobody else."')
    await expect(refusal).rejects.toThrow('would read their interview back rather than a plan')
  })

  it("refuses a plan whose milestone title is one of the person's answers", async () => {
    const copiedAnswerTitlePlan = [
      '# A board nobody can read',
      '',
      '### M1: The maintainer, and nobody else',
      '',
      '#### D1.1: Read the waiting state',
      '',
      '- Acceptance criteria:',
      '  - The board marks the epic waiting on its maintainer.',
      '',
    ].join('\n')

    const refusal = writingWith({ draft: copiedAnswerTitlePlan }).stageDraft(deliveryPlanBriefing())

    await expect(refusal).rejects.toThrow(StageDeliveryPlanIsTheAnswers)
    await expect(refusal).rejects.toThrow('milestone title "The maintainer, and nobody else"')
    await expect(refusal).rejects.toThrow('would read their interview back rather than a plan')
  })

  it('keeps a plan whose milestone reuses a phrase of an answer and is written as a milestone', async () => {
    const agentPlan = [
      '# A board nobody can read',
      '',
      '### M1: Which epic waits on me',
      '',
      '#### D1.1: Mark the epic on the board',
      '',
      '- Acceptance criteria:',
      '  - The waiting epic carries a mark naming the person it waits on.',
      '',
    ].join('\n')

    const plan = await writingWith({ draft: agentPlan }).stageDraft(deliveryPlanBriefing())

    expect(plan).toBe(agentPlan)
  })

  it('refuses a plan the milestone parser reads no milestone out of, and says what the model wrote', async () => {
    await expect(
      writingWith({ draft: 'Two milestones, coming soon.' }).stageDraft(deliveryPlanBriefing()),
    ).rejects.toThrow(/Two milestones, coming soon\./u)
  })

  it('refuses a plan whose milestones carry no deliverable, because no ticket would come of it', async () => {
    const noDeliverables = '# Epic\n\n### M1: The waiting state\n\nNothing under it.\n'

    await expect(
      writingWith({ draft: noDeliverables }).stageDraft(deliveryPlanBriefing()),
    ).rejects.toThrow(UnreadableStageDeliveryPlan)
  })

  it('refuses an answer that carries no draft at all', async () => {
    await expect(
      writingWith({ milestones: [] }).stageDraft(deliveryPlanBriefing()),
    ).rejects.toThrow(UnreadableStageDeliveryPlan)
  })

  it('refuses to write a draft for a stage whose objectives it was not given', async () => {
    await expect(
      writingWith({ draft: DELIVERY_PLAN }).stageDraft({
        ...deliveryPlanBriefing(),
        objectives: undefined,
      }),
    ).rejects.toThrow(StageWithoutObjectives)
  })
})
