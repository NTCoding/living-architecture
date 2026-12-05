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

describe('draftMarkdown', () => {
  it('renders each answered question under a heading while omitting unanswered questions', () => {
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
  it('renders milestone headings while omitting deliverables with empty answers', () => {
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
