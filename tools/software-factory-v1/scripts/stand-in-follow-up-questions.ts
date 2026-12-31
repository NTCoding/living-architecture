import type { PlanningQuestion, PlanningStage } from '@software-factory/planning-published-language'
import { stageQuestionScript } from './mock-agent-question-scripts'
import { firstSentenceOf, withoutTrailingPunctuation } from './sentence-text'
import { shortenedQuote } from './shortened-quote'

const MAX_QUOTED_ANSWER_LENGTH = 120
const FOLLOW_UP_ROUND = 2

export function answerTo(
  questions: readonly PlanningQuestion[],
  questionId: string,
): string | undefined {
  return questions.find((question) => question.id === questionId)?.answer
}

function quoteOf(answer: string): string {
  return shortenedQuote(
    withoutTrailingPunctuation(firstSentenceOf(answer)),
    MAX_QUOTED_ANSWER_LENGTH,
  )
}

/**
 * The second round is the agent reading the first: every follow-up quotes the words the person
 * actually wrote, so a reader can see which answer the agent is following up on.
 */
export function followUpQuestions(input: {
  readonly stage: PlanningStage
  readonly questions: readonly PlanningQuestion[]
}): readonly PlanningQuestion[] {
  const script = stageQuestionScript(input.stage)
  if (!script.asks) {
    return []
  }
  return script.followUps.flatMap((template) => {
    const answer = answerTo(input.questions, template.quotes)
    if (answer === undefined) {
      return []
    }
    return [
      {
        id: template.id,
        round: FOLLOW_UP_ROUND,
        question: template.ask(quoteOf(answer)),
        why: template.why,
      },
    ]
  })
}
