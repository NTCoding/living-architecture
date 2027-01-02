import { describe, expect, it } from 'vitest'
import { parsePlanningQuestion, parsePlanningStageQuestions } from '../index'

const QUESTIONS = {
  epicSlug: 'software-factory-ux',
  stage: 'problem-definition',
  updatedAt: '2026-11-29T09:00:00.000Z',
  questions: [
    {
      id: 'Q1',
      round: 1,
      question: 'Who has the problem?',
      why: 'The statement cannot name a person without it.',
    },
    {
      id: 'Q2',
      round: 1,
      question: 'What is the problem?',
      answer: 'Planning state lives in files only a command can read.',
      answeredAt: '2026-11-29T10:00:00.000Z',
    },
  ],
}

describe('parsePlanningStageQuestions', () => {
  it('parses the answer of an answered question', () => {
    const parsed = parsePlanningStageQuestions(QUESTIONS)

    expect(parsed.success && parsed.data.questions[1]?.answer).toBe(
      'Planning state lives in files only a command can read.',
    )
  })

  it('parses every question of the stage', () => {
    const parsed = parsePlanningStageQuestions(QUESTIONS)

    expect(parsed.success && parsed.data.questions).toHaveLength(2)
  })

  it('rejects a stage name that is not a planning stage', () => {
    const parsed = parsePlanningStageQuestions({ ...QUESTIONS, stage: 'not-a-stage' })

    expect(parsed.success).toBe(false)
  })
})

describe('parsePlanningQuestion', () => {
  it('parses the documents that come with a question', () => {
    const documents = [{ title: 'Option 1', markdown: '# One formatter' }]

    const parsed = parsePlanningQuestion({ id: 'Q1', round: 2, question: 'Which one?', documents })

    expect(parsed.success && parsed.data.documents).toStrictEqual(documents)
  })

  it('rejects a document without a text', () => {
    const parsed = parsePlanningQuestion({
      id: 'Q1',
      round: 2,
      question: 'Which one?',
      documents: [{ title: 'Option 1', markdown: '' }],
    })

    expect(parsed.success).toBe(false)
  })

  it('rejects a question with no text', () => {
    const parsed = parsePlanningQuestion({ id: 'Q1', round: 1, question: '' })

    expect(parsed.success).toBe(false)
  })

  it('rejects a question that does not say which round it was asked in', () => {
    const parsed = parsePlanningQuestion({ id: 'Q1', question: 'Why does it matter?' })

    expect(parsed.success).toBe(false)
  })

  it('parses a question that has no answer', () => {
    const parsed = parsePlanningQuestion({ id: 'Q1', round: 2, question: 'Why does it matter?' })

    expect(parsed.success).toBe(true)
    expect(parsed.success && parsed.data.answer).toBeUndefined()
  })

  it('parses the round a question was asked in', () => {
    const parsed = parsePlanningQuestion({ id: 'Q1', round: 2, question: 'Why does it matter?' })

    expect(parsed.success && parsed.data.round).toBe(2)
  })
})
