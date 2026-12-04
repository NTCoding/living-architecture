import type { PlanningQuestion } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { draftMarkdown } from './draft-markdown'

const QUESTION: PlanningQuestion = {
  id: 'q-risk',
  round: 1,
  question: 'Which of these would sink it?',
}

function questionWith(answer: string): PlanningQuestion {
  return { ...QUESTION, answer }
}

describe('the draft the agent writes from the answers', () => {
  it('carries every answer under the question it answered, and none for a question left open', () => {
    expect(
      draftMarkdown({
        stage: 'problem-definition',
        title: 'Waiting On Me Queue',
        questions: [
          questionWith('The maintainer cannot find the one epic waiting on them.'),
          QUESTION,
        ],
      }),
    ).toBe(
      [
        '# Waiting On Me Queue',
        '',
        '## Which of these would sink it?',
        '',
        'The maintainer cannot find the one epic waiting on them.',
        '',
      ].join('\n'),
    )
  })
})

describe('the delivery plan the agent writes', () => {
  it('names the milestones it was given, and leaves out a deliverable whose answer names none', () => {
    expect(
      draftMarkdown({
        stage: 'delivery-planning',
        title: 'Waiting On Me Queue',
        questions: [
          {
            id: 'q-milestones',
            round: 1,
            question: 'Which milestones?',
            answer: 'The badge, and the queue',
          },
          { id: 'q-acceptance', round: 1, question: 'What is accepted?', answer: ',' },
        ],
      }),
    ).toBe(
      [
        '# Waiting On Me Queue',
        '',
        '## Milestones and deliverables',
        '',
        '### M1: The badge',
        '',
        '### M2: The queue',
        '',
      ].join('\n'),
    )
  })
})
