import { PLANNING_STAGES, type PlanningStage } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { stageQuestionScript, type StageQuestionScript } from './mock-agent-question-scripts'

const OPENING_ROUND = 1
const STAGES_THAT_ASK: readonly PlanningStage[] = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery-planning',
]
const QUOTE = 'a phrase the person wrote'
// An opening question is asked before the agent has read any answer, so it cannot lean on one.
const REFERS_TO_AN_EARLIER_ANSWER = /\byou (said|described|wrote|listed|typed|answered)\b/iu
// "these three" and "that outcome" both point at something, and the page shows nothing but the question.
const POINTS_AT_SOMETHING_SHOWN = /\b(these|those|that|them)\b/iu
const NUMBERED_GROUP = /\b(?:these|those|the)\s+(two|three|four|five)\b/iu
const NUMBER_WORDS = new Map<string, number>([
  ['two', 2],
  ['three', 3],
  ['four', 4],
  ['five', 5],
])

type AskingScript = Extract<StageQuestionScript, { asks: true }>

class QuestionScriptOutOfShapeError extends Error {
  constructor(shape: string) {
    super(`The stage question scripts no longer hold the shape this rule needs: ${shape}`)
    this.name = 'QuestionScriptOutOfShapeError'
  }
}

function askingScript(stage: PlanningStage): AskingScript {
  const script = stageQuestionScript(stage)
  if (!script.asks) {
    throw new QuestionScriptOutOfShapeError(`${stage} asks no questions`)
  }
  return script
}

function openingQuestions(): readonly {
  readonly stage: PlanningStage
  readonly question: string
}[] {
  return STAGES_THAT_ASK.flatMap((stage) =>
    askingScript(stage).opening.map((question) => ({ stage, question: question.question })),
  )
}

function itemsNamedAfterColon(question: string): readonly string[] {
  const colonIndex = question.indexOf(':')
  if (colonIndex === -1) {
    return []
  }
  return question
    .slice(colonIndex + 1)
    .replace(/[?.]$/u, '')
    .split(/,|\bor\b/u)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

/**
 * A question that names a group — "these four" — is only answerable if the question itself lists the
 * group.
 */
function unshownGroups(): readonly string[] {
  return STAGES_THAT_ASK.flatMap((stage) => {
    const script = askingScript(stage)
    return script.opening.flatMap((question) => {
      const reference = NUMBERED_GROUP.exec(question.question)
      const word = reference === null ? undefined : reference[1]
      const named = word === undefined ? undefined : NUMBER_WORDS.get(word)
      if (named === undefined) {
        return []
      }
      if (itemsNamedAfterColon(question.question).length === named) {
        return []
      }
      return [`${stage}: “${question.question}” names ${String(named)} things it does not list`]
    })
  })
}

describe('stageQuestionScript opening questions', () => {
  it('has four opening questions for every stage that asks', () => {
    expect(STAGES_THAT_ASK.map((stage) => askingScript(stage).opening.length)).toStrictEqual(
      STAGES_THAT_ASK.map(() => 4),
    )
  })

  it('puts every opening question in round 1', () => {
    const rounds = STAGES_THAT_ASK.flatMap((stage) =>
      askingScript(stage).opening.map((question) => question.round),
    )
    expect(rounds.every((round) => round === OPENING_ROUND)).toBe(true)
  })

  it.each(STAGES_THAT_ASK)('gives every opening question of %s an ID of its own', (stage) => {
    const ids = askingScript(stage).opening.map((question) => question.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('ends every opening question with a question mark', () => {
    expect(openingQuestions().filter((asked) => !asked.question.endsWith('?'))).toStrictEqual([])
  })

  it('gives every opening question a reason', () => {
    const unanswered = STAGES_THAT_ASK.flatMap((stage) =>
      askingScript(stage)
        .opening.filter(
          (question) => question.why === undefined || question.why.trim().length === 0,
        )
        .map((question) => question.id),
    )
    expect(unanswered).toStrictEqual([])
  })

  it('asks questions on every stage up to delivery-planning', () => {
    expect(PLANNING_STAGES.filter((stage) => stageQuestionScript(stage).asks)).toStrictEqual([
      ...STAGES_THAT_ASK,
    ])
  })

  it('asks nothing on task-creation or planning-complete', () => {
    expect(PLANNING_STAGES.filter((stage) => !stageQuestionScript(stage).asks)).toStrictEqual([
      'task-creation',
      'planning-complete',
    ])
  })
})

describe('stageQuestionScript question references', () => {
  it('names a group of things only with the things in it', () => {
    expect(unshownGroups()).toStrictEqual([])
  })

  it('does not point at something the page does not show', () => {
    const pointing = openingQuestions()
      .filter((asked) => itemsNamedAfterColon(asked.question).length === 0)
      .filter((asked) => POINTS_AT_SOMETHING_SHOWN.test(asked.question))
      .map((asked) => `${asked.stage}: ${asked.question}`)
    expect(pointing).toStrictEqual([])
  })

  it('does not refer to an earlier answer in an opening question', () => {
    const leaning = openingQuestions()
      .filter((asked) => REFERS_TO_AN_EARLIER_ANSWER.test(asked.question))
      .map((asked) => `${asked.stage}: ${asked.question}`)
    expect(leaning).toStrictEqual([])
  })
})

describe('stageQuestionScript followUps', () => {
  it('follows up only on an opening question of the same stage', () => {
    const orphaned = STAGES_THAT_ASK.flatMap((stage) => {
      const script = askingScript(stage)
      const asked = script.opening.map((question) => question.id)
      return script.followUps
        .filter((followUp) => !asked.includes(followUp.quotes))
        .map((followUp) => `${stage}: ${followUp.id}`)
    })
    expect(orphaned).toStrictEqual([])
  })

  it('quotes the answer in every follow-up', () => {
    const unquoted = STAGES_THAT_ASK.flatMap((stage) =>
      askingScript(stage)
        .followUps.filter((followUp) => !followUp.ask(QUOTE).includes(QUOTE))
        .map((followUp) => `${stage}: ${followUp.id}`),
    )
    expect(unquoted).toStrictEqual([])
  })

  it('gives every follow-up of a stage an ID of its own', () => {
    const duplicated = STAGES_THAT_ASK.filter((stage) => {
      const ids = askingScript(stage).followUps.map((followUp) => followUp.id)
      return new Set(ids).size !== ids.length
    })
    expect(duplicated).toStrictEqual([])
  })
})
