import type { PlanningQuestion, PlanningStage } from '@software-factory/planning-published-language'
import { asSentence, firstSentenceOf, withoutTrailingPunctuation } from './sentence-text'
import { shortenedQuote } from './shortened-quote'
import { answerTo } from './stand-in-follow-up-questions'

const MAX_TITLE_LENGTH = 80

interface ScriptedSection {
  readonly heading: string
  readonly questionIds: readonly string[]
}

/**
 * The sections of each document. They have the headings that the stage files in `planning-stages/`
 * prescribe. The script only has the answers, so it leaves out the sections that need research.
 */
const DOCUMENT_SECTIONS: Readonly<Partial<Record<PlanningStage, readonly ScriptedSection[]>>> = {
  'problem-definition': [
    { heading: 'Problem statement', questionIds: ['q-what'] },
    { heading: 'Who is affected', questionIds: ['q-who', 'q-who-else'] },
    { heading: 'What happens today', questionIds: ['q-what-last-time'] },
    { heading: 'Where and when the problem occurs', questionIds: ['q-when'] },
    { heading: 'Why the problem matters', questionIds: ['q-why'] },
  ],
  'solution-exploration': [
    { heading: 'Problem anchor', questionIds: ['q-better'] },
    { heading: 'Existing solutions', questionIds: ['q-research'] },
    { heading: 'Selected product concept', questionIds: ['q-better-option'] },
    { heading: 'Unhappy paths and edge cases', questionIds: ['q-failure', 'q-failure-response'] },
    { heading: 'No-gos and exclusions', questionIds: ['q-limits'] },
  ],
  prd: [
    { heading: 'Users and use cases', questionIds: ['q-users'] },
    { heading: 'Product requirements', questionIds: ['q-essential'] },
    { heading: 'Non-goals', questionIds: ['q-later', 'q-later-or-never'] },
    { heading: 'Success criteria', questionIds: ['q-success', 'q-success-example'] },
  ],
  architecture: [
    { heading: 'Ownership and boundaries', questionIds: ['q-priority', 'q-priority-place'] },
    { heading: 'Component design', questionIds: ['q-stored', 'q-error', 'q-error-retry'] },
    { heading: 'Task generation consequences', questionIds: ['q-untouched'] },
  ],
  dogfooding: [
    {
      heading: 'New functionality added in this PRD to verify',
      questionIds: ['q-first', 'q-first-steps'],
    },
    { heading: 'What dogfooding exists today', questionIds: ['q-trusted', 'q-worst-noticed'] },
    { heading: 'What new dogfooding to add', questionIds: ['q-worst', 'q-seen'] },
  ],
}

function answersTo(
  questions: readonly PlanningQuestion[],
  questionIds: readonly string[],
): readonly string[] {
  return questionIds.flatMap((questionId) => {
    const answer = answerTo(questions, questionId)
    return answer === undefined ? [] : [answer.trim()]
  })
}

function sectionMarkdown(
  section: ScriptedSection,
  questions: readonly PlanningQuestion[],
): readonly string[] {
  const answers = answersTo(questions, section.questionIds)
  return answers.length === 0 ? [] : [`## ${section.heading}`, ...answers]
}

interface ScriptedDeliverable {
  readonly milestone: 1 | 2
  readonly titleQuestionId: string
  readonly checkQuestionIds: readonly string[]
}

const DELIVERABLES: readonly ScriptedDeliverable[] = [
  {
    milestone: 1,
    titleQuestionId: 'q-first-result',
    checkQuestionIds: ['q-first-result-check', 'q-check'],
  },
  {
    milestone: 2,
    titleQuestionId: 'q-next-result',
    checkQuestionIds: ['q-next-result-check', 'q-check'],
  },
  { milestone: 2, titleQuestionId: 'q-last-result', checkQuestionIds: ['q-check'] },
]

interface PlannedDeliverable {
  readonly milestone: number
  readonly title: string
  readonly criteria: readonly string[]
}

function titleOf(answer: string): string {
  return asSentence(
    shortenedQuote(withoutTrailingPunctuation(firstSentenceOf(answer)), MAX_TITLE_LENGTH),
  )
}

function plannedDeliverables(
  questions: readonly PlanningQuestion[],
): readonly PlannedDeliverable[] {
  return DELIVERABLES.flatMap((deliverable) => {
    const answer = answerTo(questions, deliverable.titleQuestionId)
    return answer === undefined
      ? []
      : [
          {
            milestone: deliverable.milestone,
            title: titleOf(answer),
            criteria: answersTo(questions, deliverable.checkQuestionIds),
          },
        ]
  })
}

function codedDeliverables(
  deliverables: readonly PlannedDeliverable[],
): readonly (PlannedDeliverable & { readonly code: string })[] {
  return deliverables.map((deliverable, position) => {
    const before = deliverables
      .slice(0, position)
      .filter((earlier) => earlier.milestone === deliverable.milestone)
    return {
      ...deliverable,
      code: `D${String(deliverable.milestone)}.${String(before.length + 1)}`,
    }
  })
}

/** The agents build one deliverable at a time, so each one waits for the one before it. */
function deliveryPlanMarkdown(input: {
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  const deliverables = codedDeliverables(plannedDeliverables(input.questions))
  const sections = deliverables.flatMap((deliverable, position) => {
    const previous = deliverables[position - 1]
    return [
      ...(previous?.milestone === deliverable.milestone
        ? []
        : [`### M${String(deliverable.milestone)}: ${deliverable.title}`, '']),
      `#### ${deliverable.code}: ${deliverable.title}`,
      '',
      '- Acceptance criteria:',
      ...deliverable.criteria.map((criterion) => `  - ${criterion}`),
      '- Dependencies:',
      previous === undefined ? '  - None' : `  - ${previous.code}, because it comes first`,
      '',
    ]
  })
  return [`# ${input.title}`, '', '## Milestones and deliverables', '', ...sections].join('\n')
}

export function draftMarkdown(input: {
  readonly stage: PlanningStage
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  if (input.stage === 'delivery-planning') {
    return deliveryPlanMarkdown(input)
  }
  const sections = DOCUMENT_SECTIONS[input.stage] ?? []
  return [
    `# ${input.title}`,
    ...sections.flatMap((section) => sectionMarkdown(section, input.questions)),
  ]
    .join('\n\n')
    .concat('\n')
}
