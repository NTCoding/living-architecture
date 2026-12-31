import type { PlanningQuestion } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { followUpQuestions } from './stand-in-follow-up-questions'

const QUESTION: PlanningQuestion = {
  id: 'q-risk',
  round: 1,
  question: 'Which of these would sink it?',
}

function questionWith(answer: string): PlanningQuestion {
  return { ...QUESTION, answer }
}

describe('followUpQuestions', () => {
  const LONG_ANSWER =
    'Every morning, and again after the agents have run overnight, I read every epic on the board to find the one that is waiting on me.'

  it('quotes an answer that holds no full stop as it was written', () => {
    expect(
      followUpQuestions({
        stage: 'problem-definition',
        questions: [{ ...questionWith('A maintainer, and nobody else'), id: 'q-who' }],
      }).map((question) => question.question),
    ).toStrictEqual([
      'You wrote “A maintainer, and nobody else”. Who signs off on a change that person asks for?',
    ])
  })

  it('quotes the answer it came from, shortened at a place the phrase ends', () => {
    expect(
      followUpQuestions({
        stage: 'problem-definition',
        questions: [{ ...questionWith(LONG_ANSWER), id: 'q-who' }],
      }).map((question) => question.question),
    ).toStrictEqual([
      `You wrote “Every morning, and again after the agents have run overnight, I read every epic on the board to find the one…”. Who signs off on a change that person asks for?`,
    ])
  })
})
