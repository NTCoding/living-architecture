import { readFileSync } from 'node:fs'
import type { StageAnswering } from './model-stage-writing'

/**
 * The answer file is the whole of what the agent hands back, so nothing can be read from it unless it
 * is the JSON the prompt asked for. A file that is not JSON is refused whole, rather than guessed at.
 * @riviere-role cli-error
 */
export class UnreadableAgentAnswer extends Error {
  constructor(answerPath: string) {
    super(`The answer in ${answerPath} is not JSON, so nothing it answers can be written.`)
    this.name = 'UnreadableAgentAnswer'
  }
}

/**
 * The answer is about an earlier version of the work. The agent reads the work as it is now before it
 * answers again, because an answer that ignores the newest change looks like the person wasn't heard.
 * @riviere-role cli-error
 */
export class AgentAnswerIsOutdated extends Error {
  constructor(reason: string) {
    super(
      `${reason} Nothing was saved. This is the work as it is now. Read it, then correct your answer.`,
    )
    this.name = 'AgentAnswerIsOutdated'
  }
}

/**
 * A draft is the document a person reads, so it is answered as the markdown of the markdown file the
 * prompt named. A file of JSON holds no document, and the refusal names the file, because the agent
 * has answered in the shape the questions take and has to write the prose into that file.
 * @riviere-role cli-error
 */
export class StageDraftAnsweredAsJson extends Error {
  constructor(answerPath: string) {
    super(
      `The answer in ${answerPath} is JSON, and a draft is the document itself as markdown: write the markdown into that file, with no JSON around it.`,
    )
    this.name = 'StageDraftAnsweredAsJson'
  }
}

/**
 * The answers one stage's file holds, read as the move the stage waits on takes them: a round of
 * questions as the JSON its prompt shapes, and a draft as the markdown its prompt asks for. Each reader
 * refuses what the other one takes, naming the file, because a file of the wrong shape is the agent
 * answering in the file it had in mind rather than the one the prompt printed.
 * @riviere-role main
 */
export function stageAnsweringIn(answerPath: string): StageAnswering {
  return {
    answerQuestions: async () => jsonAnswerIn(answerPath),
    answerDocument: async () => documentIn(answerPath),
  }
}

/**
 * The JSON answer the file holds: the questions a round asks, or the replies a comment round writes.
 * @riviere-role main
 */
export function jsonAnswerIn(answerPath: string): unknown {
  const answerText = readFileSync(answerPath, 'utf8')
  try {
    return JSON.parse(answerText)
  } catch {
    throw new UnreadableAgentAnswer(answerPath)
  }
}

function documentIn(answerPath: string): string {
  const document = readFileSync(answerPath, 'utf8')
  if (readsAsJson(document)) {
    throw new StageDraftAnsweredAsJson(answerPath)
  }
  return document
}

function readsAsJson(written: string): boolean {
  try {
    JSON.parse(written)
    return true
  } catch {
    return false
  }
}
