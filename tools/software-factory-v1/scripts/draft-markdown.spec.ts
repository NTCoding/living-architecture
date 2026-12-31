import type { PlanningQuestion } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { draftMarkdown } from './draft-markdown'

const QUESTION: PlanningQuestion = {
  id: 'q-risk',
  round: 1,
  question: 'Which of these would sink it?',
}

const MILESTONES_ANSWER: PlanningQuestion = {
  id: 'q-milestones',
  round: 1,
  question: 'Which milestones?',
  answer: 'The badge, and the queue',
}

function questionWith(answer: string): PlanningQuestion {
  return { ...QUESTION, answer }
}

describe('draftMarkdown', () => {
  it('writes an answered question as the heading of its answer', () => {
    expect(
      draftMarkdown({
        stage: 'problem-definition',
        title: 'Waiting On Me Queue',
        questions: [questionWith('The maintainer cannot find the one epic waiting on them.')],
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

  it('leaves out a question that has no answer', () => {
    expect(
      draftMarkdown({
        stage: 'problem-definition',
        title: 'Waiting On Me Queue',
        questions: [
          questionWith('The maintainer cannot find the one epic waiting on them.'),
          { ...QUESTION, question: 'Who decides?' },
        ],
      }),
    ).not.toContain('Who decides?')
  })

  it('writes one numbered heading per milestone of the answer', () => {
    expect(
      draftMarkdown({
        stage: 'delivery-planning',
        title: 'Waiting On Me Queue',
        questions: [MILESTONES_ANSWER],
      }),
    ).toContain(['### M1: The badge', '', '### M2: The queue'].join('\n'))
  })

  it('writes no deliverable under a milestone when the acceptance answer names none', () => {
    expect(
      draftMarkdown({
        stage: 'delivery-planning',
        title: 'Waiting On Me Queue',
        questions: [
          MILESTONES_ANSWER,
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
