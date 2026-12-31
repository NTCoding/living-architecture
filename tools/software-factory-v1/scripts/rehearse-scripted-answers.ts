import { ISSUE_HEADINGS } from './issue-acceptance'

const STAGE_OPENING = /^You are the planning agent for one epic, and the epic has reached (.+)\.$/mu
const DELIVERABLE_HEADING = /^#### (D\d+\.\d+): (.+)$/mu
const MILESTONE_LINE = /^\*\*Milestone:\*\* .+$/mu
const THREAD_HEADING = /^### (T-\d+), on the ([\w-]+) document, quoted under /gmu

/**
 * The count of questions one round asks: four for the round a stage opens on, two for the round that
 * follows. A round of any other size is not a round the factory asks for.
 * @riviere-role external-client-model
 */
export type ScriptedQuestionCount = 4 | 2

/** @riviere-role external-client-model */
export interface ScriptedQuestion {
  readonly id: string
  readonly question: string
  readonly why: string
}

/** @riviere-role external-client-model */
export interface ScriptedThreadReply {
  readonly threadId: string
  readonly body: string
}

/**
 * The replies to the threads a comment prompt quotes, said as the one member the bridge reads from the
 * answer file.
 * @riviere-role external-client-model
 */
export interface ScriptedCommentAnswers {
  readonly replies: readonly ScriptedThreadReply[]
}

/**
 * The stage a prompt is asking about, which is the stage named in its opening line. A prompt that does
 * not open that way is not a stage prompt, and its answer cannot be scripted.
 * @riviere-role external-client-service
 */
export function stageOf(prompt: string): string | undefined {
  const matched = STAGE_OPENING.exec(prompt)
  return matched === null ? undefined : String(matched[1]).trim()
}

/**
 * The questions one round asks, answered in the shape the bridge writes into the answer file. They are
 * about the stage the prompt named, so a scripted round reads as an answer to that stage's question.
 * @riviere-role external-client-service
 */
export function questionsFor(
  stage: string,
  count: ScriptedQuestionCount,
): readonly ScriptedQuestion[] {
  return Array.from({ length: count }, (_, position) => {
    const number = position + 1
    return {
      id: `${stage}-${count === 4 ? 'open' : 'follow'}-${number}`,
      question:
        count === 4
          ? `What does the person who runs this need number ${number} to settle about ${stage}?`
          : `You answered something about ${stage} in round one. What follows from it for number ${number}?`,
      why: `Names one thing the ${stage} document has to decide.`,
    }
  })
}

/**
 * The draft each stage is answered with. They live here rather than in the agent so the rehearsal can
 * hand in the same answer itself where a row runs the command from somewhere else.
 * @riviere-role external-client-service
 */
export const DRAFTS_BY_STAGE: Readonly<Record<string, string>> = {
  'problem-definition': [
    '# The queue that names what waits on me',
    '',
    '## The problem',
    '',
    'The maintainer runs the planning alone, and nothing on the page says which epic is holding on a decision they have not made. Every epic has to be opened to find out, so the epic that needs a day of attention looks exactly like the five that do not.',
    '',
    '## What the queue changes',
    '',
    'One row above the board names the epic whose last round has no answer, so the morning starts with the one decision that is already owed rather than with a search through every epic.',
    '',
    '## What it leaves alone',
    '',
    'An epic waiting on nobody is not named, and nothing about an epic that is moving changes.',
    '',
  ].join('\n'),
  'solution-exploration': [
    '# The queue that names what waits on me',
    '',
    '## The shape of the answer',
    '',
    'A single row above the board names the epic whose last round is unanswered, reading the stage questions of every active epic and keeping the ones nobody has answered yet.',
    '',
    '## What it leaves alone',
    '',
    'Every other epic stays where it is, and the board keeps the columns it has.',
    '',
    '## Why this shape',
    '',
    'The decision is already written down by the stage machinery, so the row costs no new state and cannot disagree with the epic it names.',
    '',
  ].join('\n'),
  prd: [
    '# The queue that names what waits on me',
    '',
    '## What the queue shows',
    '',
    'The queue shows the title of the epic and the round it waits on, so the maintainer decides without opening it. A round with no answer is the whole of the condition, so nothing else has to be asked of the epic.',
    '',
    '## What the queue leaves out',
    '',
    'An epic that waits on nobody is never named here, and a finished epic leaves the queue when it leaves planning.',
    '',
    '## How the person reads it',
    '',
    'The row sits above the board and reads at a glance: the epic, the round, and how long the round has been open.',
    '',
  ].join('\n'),
  architecture: [
    '# The queue that names what waits on me',
    '',
    '## Where the queue is decided',
    '',
    'The board projection holds the decision. It reads the stage questions of every active epic and keeps the epics whose last round has no answer, so the page and any other reader of the board get the same row.',
    '',
    '## What the page reads',
    '',
    'The page reads the projection and draws one row for each epic it names. The row is drawn from the same response the board already asks for, so opening the page costs no extra read.',
    '',
    '## What stays where it is',
    '',
    'The stage machine keeps deciding when a round is open, and the queue never writes anything.',
    '',
  ].join('\n'),
  dogfooding: [
    '# The queue that names what waits on me',
    '',
    '## How the factory proves the queue',
    '',
    'The maintainer walks one epic through the eight planning stages and watches the queue name that epic at each step, with the round it waits on beside it. A step that leaves the epic waiting on nobody must leave the queue empty.',
    '',
    '## What is written down',
    '',
    'Each step carries the command that was run and the line that proves it, so a later reader can repeat the walk without guessing what was seen.',
    '',
  ].join('\n'),
  'delivery-planning': [
    '# The queue that names what waits on me',
    '',
    '## Milestones and deliverables',
    '',
    '### M1: A row above the board names the epic that waits on the maintainer',
    '',
    '#### D1.1: The queue reads the stage questions of every active epic',
    '',
    '- Acceptance criteria:',
    '  - The queue names every active epic whose last round carries no answer.',
    '  - An epic whose last round carries an answer is not named.',
    '- Dependencies:',
    '  - None',
    '',
    '#### D1.2: The queue names the round the epic waits on',
    '',
    '- Acceptance criteria:',
    '  - Each row states the round that is open, beside the title of the epic.',
    '- Dependencies:',
    '  - D1.1, because the row needs the epic it reads',
    '',
    '### M2: A finished epic leaves the queue',
    '',
    '#### D2.1: The queue holds only epics that are still in planning',
    '',
    '- Acceptance criteria:',
    '  - An epic at planning complete is not named in the queue.',
    '- Dependencies:',
    '  - D1.2, because both change the same row',
    '',
  ].join('\n'),
}

/**
 * The prompt asks for an issue and doesn't have the deliverable or the milestone line the issue is
 * written from.
 * @riviere-role cli-error
 */
export class IssuePromptWithoutDeliverable extends Error {
  constructor(prompt: string) {
    super(`the prompt asks for an issue and has no deliverable to write it from:\n${prompt}`)
    this.name = 'IssuePromptWithoutDeliverable'
  }
}

/**
 * The GitHub issue for the deliverable a prompt asks about, with every section an issue has.
 * @riviere-role external-client-service
 */
export function issueFor(prompt: string): string {
  const [ruled, deliverable] = prompt.split('The deliverable this issue is for,')
  const heading = DELIVERABLE_HEADING.exec(String(deliverable))
  const milestoneLine = MILESTONE_LINE.exec(String(deliverable))
  if (ruled === undefined || heading === null || milestoneLine === null) {
    throw new IssuePromptWithoutDeliverable(prompt)
  }
  return [
    `# ${String(heading[2])}`,
    '',
    milestoneLine[0],
    '**PRD:** `prd.md`',
    '**Architecture:** `architecture.md`',
    `**Delivery plan:** \`delivery.md\` ${String(heading[1])}`,
    '',
    ...ISSUE_HEADINGS.flatMap((title) => [
      title,
      '',
      `What the approved documents say about ${String(heading[1])}.`,
      '',
    ]),
  ].join('\n')
}

/**
 * The replies to every comment thread a prompt quotes, answered as the bridge writes them into the
 * answer file. A prompt that quotes no thread is answered with no replies, which is what the bridge
 * refuses.
 * @riviere-role external-client-service
 */
export function commentRepliesFor(prompt: string): ScriptedCommentAnswers {
  return {
    replies: [...prompt.matchAll(THREAD_HEADING)].map((matched) => ({
      threadId: String(matched[1]),
      body: `About ${String(matched[1])}: the sentence you quoted is the one that decides how the row reads, so the document keeps it and states the round beside the title.`,
    })),
  }
}
