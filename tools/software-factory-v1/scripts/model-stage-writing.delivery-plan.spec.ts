import { describe, expect, it } from 'vitest'
import {
  StageDraftIsTheAnswers,
  StageDraftCitesMissingPath,
  StageAcceptanceLineIsFirstPerson,
  UnreadableStageDeliveryPlan,
  UnreadableStageDraft,
  type RepositoryPaths,
} from './stage-draft-acceptance'
import {
  StageWithoutObjectives,
  modelStageWriting,
  stageDraftPrompt,
  type StageQuestionAnswering,
} from './model-stage-writing'
import type { StageDraftBriefing, StageWriting } from './stage-writing'

const REPOSITORY_PATHS: RepositoryPaths = { pathExists: () => true }

const OBJECTIVES = ['# problem-definition', '', '### W1 — Who', 'The people affected.'].join('\n')

const ANSWERS_SENT = [
  {
    id: 'board-reader',
    round: 1,
    question: 'Who opens the board first?',
    why: 'The draft names them.',
    answer: 'The maintainer, and nobody else.',
    answeredAt: '2026-11-29T09:00:00.000Z',
  },
  {
    id: 'what-wrong',
    round: 1,
    question: 'What goes wrong there?',
    why: 'The draft names the problem.',
    answer: 'Nothing says which epic waits on me, so I open every one.',
    answeredAt: '2026-11-29T09:01:00.000Z',
  },
]

function deliveryPlanBriefing(): StageDraftBriefing {
  return {
    stage: 'delivery-planning',
    objectives: OBJECTIVES,
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once, so the one that needs work is lost.',
    answeredQuestions: ANSWERS_SENT,
  }
}

function problemDefinitionDraftBriefing(): StageDraftBriefing {
  return {
    ...deliveryPlanBriefing(),
    stage: 'problem-definition',
  }
}

const DELIVERY_PLAN = [
  '# A board nobody can read',
  '',
  '## Milestones and deliverables',
  '',
  '### M1: The waiting state on the epic',
  '',
  '#### D1.1: Read the waiting state',
  '',
  '- Acceptance criteria:',
  '  - The board names the epic waiting on its maintainer.',
  '',
  '### M2: The badge on the board',
  '',
  '#### D2.1: Show the badge',
  '',
  '- Acceptance criteria:',
  '  - The waiting epic is the first the maintainer sees.',
  '',
].join('\n')

const PROBLEM_DRAFT = [
  '# A board nobody can read',
  '',
  '## Affected maintainer',
  '',
  'The maintainer opens every epic one by one because nothing marks what is waiting.',
  '',
].join('\n')

function answeringWith(answer: unknown): StageQuestionAnswering {
  return { answer: async () => answer }
}

function writingWith(answer: unknown): StageWriting {
  return modelStageWriting(answeringWith(answer), REPOSITORY_PATHS)
}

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

  it('keeps a document whose sections settle the subject, even where one heading echoes a question', async () => {
    const settledSubject = [
      '# A board nobody can read',
      '',
      '## Affected maintainer',
      '',
      'One person runs this repository, so every epic they cannot read is a day lost.',
      '',
      '## What goes wrong there',
      '',
      'Nothing says which epic is waiting, so every epic is opened.',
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

describe('stageDraftPrompt', () => {
  const prompt = stageDraftPrompt(deliveryPlanBriefing())

  it('carries the answers the plan is read off, question and answer together', () => {
    expect(prompt).toContain('The answers the person has sent you, in the order you asked:')
    expect(prompt).toContain('Q: Who opens the board first?')
    expect(prompt).toContain('A: The maintainer, and nobody else.')
  })

  it('names the shape the milestone parser reads', () => {
    expect(prompt).toContain('### M1: <the name of the first milestone the person asked for>')
    expect(prompt).toContain('#### D1.1: <one deliverable that gets that milestone to its end>')
    expect(prompt).toContain('- Acceptance criteria:')
    expect(prompt).toContain(
      '<a condition that is true once this deliverable is done, in the third person or the imperative>',
    )
  })

  it("asks for an acceptance line that is a condition, not the person's own sentence", () => {
    expect(prompt).toContain(
      'Every acceptance line states a condition someone could check once the deliverable is done, in the third person or the imperative',
    )
    expect(prompt).toContain('no acceptance line carries "I", "we", "my", "our" or "us"')
  })

  it('forbids citing a record nobody created, in the plan and in every other document', () => {
    expect(prompt).toContain(
      'Name no record nobody created: no "recorded at `…`", no "see the file", no "in `…`", and no repository path that does not already exist.',
    )
    expect(stageDraftPrompt(problemDefinitionDraftBriefing())).toContain(
      'A document may point at a decision the person made; it may never cite a file, a directory or a record that is not there',
    )
  })

  it('says the plan names as many milestones as the person named, no more', () => {
    expect(prompt).toContain('One `### M<n>` heading per milestone the person named')
    expect(prompt).toContain('If they named two, the plan has two.')
  })

  it('asks for the draft as JSON carrying the markdown', () => {
    expect(prompt).toContain('{"draft":"<that markdown, with a \\n between lines>"}')
  })

  it('forbids a question above a heading and an answer copied out as a section body', () => {
    const prosePrompt = stageDraftPrompt(problemDefinitionDraftBriefing())

    expect(prosePrompt).toContain(
      'Never make a question above a heading, in its own words or in yours',
    )
    expect(prosePrompt).toContain('never write a "Q1", "Question 1" or "A:" label')
    expect(prosePrompt).toContain('it is never a section body copied out as the person typed it')
  })

  it('forbids a preamble about the interview and asks for the draft as JSON carrying the markdown', () => {
    const prosePrompt = stageDraftPrompt(problemDefinitionDraftBriefing())

    expect(prosePrompt).toContain(
      'Do not open with a line about the interview, such as "Written from your 4 answers."',
    )
    expect(prosePrompt).toContain('{"draft":"<that markdown, with a \\n between lines>"}')
  })
})
