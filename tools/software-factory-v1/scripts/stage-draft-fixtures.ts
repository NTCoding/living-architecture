import { modelStageWriting, type StageAnswering } from './model-stage-writing'
import type { StageDraftBriefing, StageWriting } from './stage-writing'
import type { RepositoryPaths } from './stage-draft-acceptance'

const REPOSITORY_PATHS: RepositoryPaths = {
  pathExists: () => true,
  markdownAt: () => undefined,
}

/**
 * An answering that gives one of the two answers a stage takes, so a spec asking it for the other one
 * hears that it asked the wrong fixture rather than reading an answer of the wrong shape.
 */
class UnaskedAnswer extends Error {
  constructor(answers: string) {
    super(
      `This answering gives the stage its ${answers}, and a spec asked it for the other answer.`,
    )
    this.name = 'UnaskedAnswer'
  }
}

const STAGE_RULES = ['# problem-definition', '', '### W1 — Who', 'The people affected.'].join('\n')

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

const FOUR_ANSWERS_SENT = [
  ...ANSWERS_SENT,
  {
    id: 'when-opened',
    round: 1,
    question: 'When is the board opened?',
    why: 'The draft names the moment.',
    answer: 'Every morning, before the stand-up.',
    answeredAt: '2026-11-29T09:02:00.000Z',
  },
  {
    id: 'what-helps',
    round: 1,
    question: 'What would help most?',
    why: 'The draft carries the fix.',
    answer: 'A mark on the epic that waits on somebody.',
    answeredAt: '2026-11-29T09:03:00.000Z',
  },
]

function deliveryPlanBriefing(): StageDraftBriefing {
  return {
    stage: 'delivery-planning',
    stageRules: STAGE_RULES,
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    paths: [],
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

function answeringQuestionsWith(answer: unknown, askedPrompts: string[] = []): StageAnswering {
  return {
    answerQuestions: async (prompt) => {
      askedPrompts.push(prompt)
      return answer
    },
    answerDocument: async () => {
      throw new UnaskedAnswer('questions')
    },
  }
}

function answeringDocumentWith(document: string, askedPrompts: string[] = []): StageAnswering {
  return {
    answerQuestions: async () => {
      throw new UnaskedAnswer('document')
    },
    answerDocument: async (prompt) => {
      askedPrompts.push(prompt)
      return document
    },
  }
}

function writingWith(
  document: string,
  repositoryPaths: RepositoryPaths = REPOSITORY_PATHS,
): StageWriting {
  return modelStageWriting(answeringDocumentWith(document), repositoryPaths)
}

export {
  ANSWERS_SENT,
  DELIVERY_PLAN,
  FOUR_ANSWERS_SENT,
  PROBLEM_DRAFT,
  REPOSITORY_PATHS,
  answeringDocumentWith,
  answeringQuestionsWith,
  deliveryPlanBriefing,
  problemDefinitionDraftBriefing,
  writingWith,
}
