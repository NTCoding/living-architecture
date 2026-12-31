import type { PlanningQuestion, PlanningStage } from '@software-factory/planning-published-language'
import { asSentence, firstSentenceOf, withoutTrailingPunctuation } from './sentence-text'
import { answerTo } from './stand-in-follow-up-questions'

const MILESTONE_ANSWERS_QUESTION_ID = 'q-milestones'
const DELIVERABLE_QUESTION_IDS = ['q-acceptance', 'q-order', 'q-cut'] as const
const MILESTONE_COUNT_CLAUSE = /^(one|two|three|four|five|\d+)\s+milestones?$/iu
// A name is split on its comma or on the word joining two names. One space either side of that
// word is enough, because every clause is trimmed before it is named.
const NAME_SEPARATOR = /,|\sand\s/u

function clauseTitles(answer: string): readonly string[] {
  return answer
    .split(NAME_SEPARATOR)
    .map(withoutTrailingPunctuation)
    .filter((clause) => clause.length > 0)
}

function milestoneTitles(questions: readonly PlanningQuestion[]): readonly string[] {
  const answer = answerTo(questions, MILESTONE_ANSWERS_QUESTION_ID)
  if (answer === undefined) {
    return []
  }
  const clauses = clauseTitles(answer)
  const first = clauses[0]
  const named =
    first !== undefined && MILESTONE_COUNT_CLAUSE.test(first) ? clauses.slice(1) : clauses
  return named.map(asSentence)
}

interface DeliveryDeliverable {
  readonly title: string
  readonly acceptance: string
}

function deliverablesOf(questions: readonly PlanningQuestion[]): readonly DeliveryDeliverable[] {
  return DELIVERABLE_QUESTION_IDS.flatMap((questionId) => {
    const answer = answerTo(questions, questionId)
    if (answer === undefined) {
      return []
    }
    const title = clauseTitles(firstSentenceOf(answer))[0]
    return title === undefined ? [] : [{ title: asSentence(title), acceptance: answer }]
  })
}

function milestoneIndexOf(
  position: number,
  deliverableCount: number,
  milestoneCount: number,
): number {
  return Math.floor((position * milestoneCount) / deliverableCount)
}

function deliverableMarkdown(
  deliverable: DeliveryDeliverable,
  milestoneOrdinal: number,
  position: number,
): readonly string[] {
  return [
    `#### D${String(milestoneOrdinal)}.${String(position + 1)}: ${deliverable.title}`,
    '',
    '- Acceptance criteria:',
    `  - ${deliverable.acceptance}`,
    '',
  ]
}

function deliveryPlanMarkdown(input: {
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  const milestones = milestoneTitles(input.questions)
  const deliverables = deliverablesOf(input.questions)
  const sections = milestones.flatMap((milestone, milestoneIndex) => {
    const assigned = deliverables.filter(
      (_deliverable, position) =>
        milestoneIndexOf(position, deliverables.length, milestones.length) === milestoneIndex,
    )
    return [
      `### M${String(milestoneIndex + 1)}: ${milestone}`,
      '',
      ...assigned.flatMap((deliverable, position) =>
        deliverableMarkdown(deliverable, milestoneIndex + 1, position),
      ),
    ]
  })
  return [`# ${input.title}`, '', '## Milestones and deliverables', '', ...sections].join('\n')
}

function answersMarkdown(input: {
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  const sections = input.questions.flatMap((question) =>
    question.answer === undefined ? [] : [`## ${question.question}\n\n${question.answer}\n`],
  )
  return sections.length === 0 ? `# ${input.title}\n` : `# ${input.title}\n\n${sections.join('\n')}`
}

export function draftMarkdown(input: {
  readonly stage: PlanningStage
  readonly title: string
  readonly questions: readonly PlanningQuestion[]
}): string {
  if (input.stage === 'delivery-planning') {
    return deliveryPlanMarkdown(input)
  }
  return answersMarkdown(input)
}
