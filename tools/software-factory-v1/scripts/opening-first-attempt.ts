import type {
  AgentFirstAttempt,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { stageQuestionScript } from './mock-agent-question-scripts'
import { firstSentenceOf, withoutTrailingPunctuation } from './sentence-text'
import { shortenedQuote } from './shortened-quote'

const MAX_QUOTED_PHRASE_LENGTH = 56
const SECTION_HEADING = /^##[ \t]+/

export class MissingFirstAttemptSourceError extends Error {
  constructor(stage: PlanningStage) {
    super(`The agent cannot make its first attempt at ${stage} without the document before it.`)
    this.name = 'MissingFirstAttemptSourceError'
  }
}

function paragraphAfterFirstSection(markdown: string): string | undefined {
  const lines = markdown.split('\n').map((line) => line.trim())
  const headingIndex = lines.findIndex((line) => SECTION_HEADING.test(line))
  if (headingIndex === -1) {
    return undefined
  }
  const body = lines.slice(headingIndex + 1)
  const start = body.findIndex((line) => line.length > 0)
  if (start === -1) {
    return undefined
  }
  const paragraph: string[] = []
  for (const line of body.slice(start)) {
    if (line.length === 0) {
      break
    }
    paragraph.push(line)
  }
  return paragraph.join(' ')
}

function quotedPhraseOf(markdown: string | undefined, stage: PlanningStage): string {
  const paragraph = markdown === undefined ? undefined : paragraphAfterFirstSection(markdown)
  if (paragraph === undefined) {
    throw new MissingFirstAttemptSourceError(stage)
  }
  return shortenedQuote(
    withoutTrailingPunctuation(firstSentenceOf(paragraph)),
    MAX_QUOTED_PHRASE_LENGTH,
  )
}

/**
 * The block a stage opens with. The agent makes its first attempt at the stage's work from the
 * document the stage before it wrote, and quotes a phrase from that document so a reader can see
 * the agent read their work rather than inventing from nothing.
 */
export function openingFirstAttempt(input: {
  readonly stage: PlanningStage
  readonly previousMarkdown: string | undefined
}): AgentFirstAttempt | undefined {
  const script = stageQuestionScript(input.stage)
  if (!script.asks || script.firstAttempt === undefined) {
    return undefined
  }
  return {
    title: script.firstAttempt.title(quotedPhraseOf(input.previousMarkdown, input.stage)),
    lines: script.firstAttempt.lines,
  }
}
