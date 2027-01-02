import {
  PLANNING_STAGES,
  type PlanningQuestion,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { draftMarkdown } from './draft-markdown'
import { stageQuestionScript } from './mock-agent-question-scripts'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'

const TITLE = 'Find the epic that waits on me'
const STAGES_WITH_QUESTIONS = PLANNING_STAGES.filter((stage) => stageQuestionScript(stage).asks)

function answered(id: string, answer: string): PlanningQuestion {
  return { id, round: 1, question: 'What goes wrong today?', answer }
}

function everyQuestionOf(stage: PlanningStage): readonly PlanningQuestion[] {
  const script = stageQuestionScript(stage)
  return script.asks
    ? [
        ...script.opening.map((question) => ({ ...question, answer: `Answer to ${question.id}` })),
        ...script.followUps.map((followUp) => ({
          id: followUp.id,
          round: 2,
          question: followUp.ask('an answer'),
          answer: `Answer to ${followUp.id}`,
        })),
      ]
    : []
}

function draftWithEveryAnswer(stage: PlanningStage): string {
  return draftMarkdown({ stage, title: TITLE, questions: everyQuestionOf(stage) })
}

describe('draftMarkdown', () => {
  it('writes the answers under the headings of the document', () => {
    expect(
      draftMarkdown({
        stage: 'problem-definition',
        title: TITLE,
        questions: [
          answered('q-what', 'I can’t see which epic waits on me.'),
          answered('q-who', 'The maintainer.'),
        ],
      }),
    ).toBe(
      [
        `# ${TITLE}`,
        '',
        '## Problem statement',
        '',
        'I can’t see which epic waits on me.',
        '',
        '## Who is affected',
        '',
        'The maintainer.',
        '',
      ].join('\n'),
    )
  })

  it('leaves out the section of a question without an answer', () => {
    expect(
      draftMarkdown({
        stage: 'problem-definition',
        title: TITLE,
        questions: [{ id: 'q-what', round: 1, question: 'What goes wrong today?' }],
      }),
    ).toBe(`# ${TITLE}\n`)
  })

  it.each(STAGES_WITH_QUESTIONS)('uses every answer of %s', (stage) => {
    const draft = draftWithEveryAnswer(stage)
    const unused = everyQuestionOf(stage).filter(
      (question) => question.answer !== undefined && !draft.includes(question.answer),
    )

    expect(unused.map((question) => question.id)).toStrictEqual([])
  })

  it.each(STAGES_WITH_QUESTIONS)('only uses headings from the stage file of %s', (stage) => {
    const stageFile = readFileSync(`${STAGE_INSTRUCTIONS_DIRECTORY}/${stage}.md`, 'utf8')
    const headings = draftWithEveryAnswer(stage)
      .split('\n')
      .filter((line) => line.startsWith('## '))
      .map((line) => line.slice('## '.length))

    expect(headings.filter((heading) => !stageFile.includes(heading))).toStrictEqual([])
  })

  it('writes a document without sections for a stage without questions', () => {
    expect(draftMarkdown({ stage: 'task-creation', title: TITLE, questions: [] })).toBe(
      `# ${TITLE}\n`,
    )
  })
})
