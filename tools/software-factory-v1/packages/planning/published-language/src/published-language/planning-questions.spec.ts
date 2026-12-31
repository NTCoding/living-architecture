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
      options: [{ label: 'The maintainer', detail: 'Runs the repository alone.' }],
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
  it('parses the options of a question', () => {
    const parsed = parsePlanningStageQuestions(QUESTIONS)

    expect(parsed.success && parsed.data.questions[0]?.options?.[0]?.label).toBe('The maintainer')
  })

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

  it('parses the first attempt the agent shows above a stage’s questions', () => {
    const parsed = parsePlanningStageQuestions({
      ...QUESTIONS,
      firstAttempt: {
        title:
          'Three options I would try, from “Planning state lives in files only a command can read”',
        lines: [
          'Show it where the person looks.',
          'Say it once, when it changes.',
          'Take the state away.',
        ],
      },
    })

    expect(parsed.success && parsed.data.firstAttempt?.lines).toStrictEqual([
      'Show it where the person looks.',
      'Say it once, when it changes.',
      'Take the state away.',
    ])
  })

  it('rejects a first attempt that shows no lines', () => {
    const parsed = parsePlanningStageQuestions({
      ...QUESTIONS,
      firstAttempt: { title: 'Three options I would try', lines: [] },
    })

    expect(parsed.success).toBe(false)
  })

  it('rejects a stage name that is not a planning stage', () => {
    const parsed = parsePlanningStageQuestions({ ...QUESTIONS, stage: 'not-a-stage' })

    expect(parsed.success).toBe(false)
  })
})

describe('parsePlanningQuestion', () => {
  it('rejects a question with no text', () => {
    const parsed = parsePlanningQuestion({ id: 'Q1', round: 1, question: '' })

    expect(parsed.success).toBe(false)
  })

  it('rejects a question that does not say which round it was asked in', () => {
    const parsed = parsePlanningQuestion({ id: 'Q1', question: 'Why does it matter?' })

    expect(parsed.success).toBe(false)
  })

  it('parses a question that has no options', () => {
    const parsed = parsePlanningQuestion({ id: 'Q1', round: 2, question: 'Why does it matter?' })

    expect(parsed.success).toBe(true)
    expect(parsed.success && parsed.data.options).toBeUndefined()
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
