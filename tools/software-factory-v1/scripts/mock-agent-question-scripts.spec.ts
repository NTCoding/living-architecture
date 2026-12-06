import { PLANNING_STAGES, type PlanningStage } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import {
  stageQuestionScript,
  type FirstAttemptTemplate,
  type StageQuestionScript,
} from './mock-agent-question-scripts'

const OPENING_ROUND = 1
const STAGES_THAT_ASK: readonly PlanningStage[] = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery-planning',
]
const STAGES_THAT_ASK_NOTHING: readonly PlanningStage[] = ['task-creation', 'planning-complete']
const FIRST_STAGE: PlanningStage = 'problem-definition'
const QUOTE = 'a phrase the person wrote'
// An opening question is asked before the agent has read any answer, so it cannot lean on one.
const REFERS_TO_AN_EARLIER_ANSWER = /\byou (said|described|wrote|listed|typed|answered)\b/iu
// "these three" and "that outcome" both point at something, and the card has to show it.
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

function firstAttemptOf(stage: PlanningStage): FirstAttemptTemplate {
  const script = askingScript(stage)
  if (script.firstAttempt === undefined) {
    throw new QuestionScriptOutOfShapeError(`${stage} shows no first attempt`)
  }
  return script.firstAttempt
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
 * A question that names a group — "these four" — is only answerable if the group is on the card,
 * either as that many lines of the block above the questions or listed in the question itself.
 */
function unshownGroups(): readonly string[] {
  return STAGES_THAT_ASK.flatMap((stage) => {
    const script = askingScript(stage)
    const shownLines = script.firstAttempt === undefined ? 0 : script.firstAttempt.lines.length
    return script.opening.flatMap((question) => {
      const reference = NUMBERED_GROUP.exec(question.question)
      const word = reference === null ? undefined : reference[1]
      const named = word === undefined ? undefined : NUMBER_WORDS.get(word)
      if (named === undefined) {
        return []
      }
      if (named === shownLines || itemsNamedAfterColon(question.question).length === named) {
        return []
      }
      return [`${stage}: “${question.question}” names ${String(named)} things the card cannot show`]
    })
  })
}

describe('stageQuestionScript opening questions', () => {
  it('asks four opening questions on every stage that asks', () => {
    expect(STAGES_THAT_ASK.map((stage) => askingScript(stage).opening.length)).toStrictEqual(
      STAGES_THAT_ASK.map(() => 4),
    )
  })

  it('asks all four opening questions in round one', () => {
    const rounds = STAGES_THAT_ASK.flatMap((stage) =>
      askingScript(stage).opening.map((question) => question.round),
    )
    expect(rounds.every((round) => round === OPENING_ROUND)).toBe(true)
  })

  it('gives every opening question an id of its own that ends in a question mark', () => {
    for (const stage of STAGES_THAT_ASK) {
      const ids = askingScript(stage).opening.map((question) => question.id)
      expect(new Set(ids).size).toBe(ids.length)
      expect(
        askingScript(stage)
          .opening.filter((question) => !question.question.endsWith('?'))
          .map((question) => question.id),
      ).toStrictEqual([])
    }
  })

  it('says why the stage asks each of its four questions', () => {
    const unanswered = STAGES_THAT_ASK.flatMap((stage) =>
      askingScript(stage)
        .opening.filter(
          (question) => question.why === undefined || question.why.trim().length === 0,
        )
        .map((question) => question.id),
    )
    expect(unanswered).toStrictEqual([])
  })

  it('asks nothing on the stages that end the flow', () => {
    expect(
      STAGES_THAT_ASK_NOTHING.filter((stage) => stageQuestionScript(stage).asks),
    ).toStrictEqual([])
  })

  it('covers every stage of the flow with one of the two shapes', () => {
    expect([...STAGES_THAT_ASK, ...STAGES_THAT_ASK_NOTHING]).toStrictEqual([...PLANNING_STAGES])
  })
})

describe('stageQuestionScript firstAttempt', () => {
  it('makes its first attempt on every stage that reads a document the stage before wrote', () => {
    const withoutAttempt = STAGES_THAT_ASK.filter((stage) => stage !== FIRST_STAGE).filter(
      (stage) => askingScript(stage).firstAttempt === undefined,
    )
    expect(withoutAttempt).toStrictEqual([])
  })

  it('makes no first attempt on the first stage, which has no document before it', () => {
    expect(askingScript(FIRST_STAGE).firstAttempt).toBeUndefined()
  })

  it('quotes the document before it in the title of every attempt', () => {
    const unquoted = STAGES_THAT_ASK.filter((stage) => stage !== FIRST_STAGE).filter(
      (stage) => !firstAttemptOf(stage).title(QUOTE).includes(QUOTE),
    )
    expect(unquoted).toStrictEqual([])
  })

  it('gives every attempt at least one line to show', () => {
    const empty = STAGES_THAT_ASK.filter((stage) => stage !== FIRST_STAGE).filter(
      (stage) => firstAttemptOf(stage).lines.length === 0,
    )
    expect(empty).toStrictEqual([])
  })
})

describe('stageQuestionScript question references', () => {
  it('names the group a question points at, rather than a group the card never shows', () => {
    expect(unshownGroups()).toStrictEqual([])
  })

  it('points at nothing on a stage that shows no first attempt', () => {
    const stagesWithoutAttempt = STAGES_THAT_ASK.filter(
      (stage) => askingScript(stage).firstAttempt === undefined,
    )
    const pointing = stagesWithoutAttempt.flatMap((stage) =>
      askingScript(stage)
        .opening.filter((question) => POINTS_AT_SOMETHING_SHOWN.test(question.question))
        .map((question) => `${stage}: ${question.id}`),
    )
    expect(pointing).toStrictEqual([])
  })

  it('does not send a question back to an answer the person has not written yet', () => {
    const leaning = openingQuestions()
      .filter((asked) => REFERS_TO_AN_EARLIER_ANSWER.test(asked.question))
      .map((asked) => `${asked.stage}: ${asked.question}`)
    expect(leaning).toStrictEqual([])
  })
})

describe('stageQuestionScript followUps', () => {
  it('follows up on a question its stage asked in the opening round', () => {
    const orphaned = STAGES_THAT_ASK.flatMap((stage) => {
      const script = askingScript(stage)
      const asked = script.opening.map((question) => question.id)
      return script.followUps
        .filter((followUp) => !asked.includes(followUp.quotes))
        .map((followUp) => `${stage}: ${followUp.id}`)
    })
    expect(orphaned).toStrictEqual([])
  })

  it('quotes the answer it follows up on', () => {
    const unquoted = STAGES_THAT_ASK.flatMap((stage) =>
      askingScript(stage)
        .followUps.filter((followUp) => !followUp.ask(QUOTE).includes(QUOTE))
        .map((followUp) => `${stage}: ${followUp.id}`),
    )
    expect(unquoted).toStrictEqual([])
  })

  it('gives every follow-up an id of its own', () => {
    const duplicated = STAGES_THAT_ASK.filter((stage) => {
      const ids = askingScript(stage).followUps.map((followUp) => followUp.id)
      return new Set(ids).size !== ids.length
    })
    expect(duplicated).toStrictEqual([])
  })
})
