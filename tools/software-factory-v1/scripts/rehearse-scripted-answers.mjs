// The answers the scripted agent gives, and the two markers that say which move a prompt asks for.
// They live outside the agent so the rehearsal can hand in the same answer itself where a row needs
// the command run from somewhere other than the agent's own loop.

const STAGE_OPENING = /^You are the planning agent for one epic, and the epic has reached (.+)\.$/mu
const THREAD_HEADING = /^### (T-\d+), on the ([\w-]+) document, quoted under /gmu

export function stageOf(prompt) {
  const matched = STAGE_OPENING.exec(prompt)
  return matched === null ? undefined : matched[1].trim()
}

export function questionsFor(stage, count) {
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

export const DRAFTS_BY_STAGE = {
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
    '',
    '#### D1.2: The queue names the round the epic waits on',
    '',
    '- Acceptance criteria:',
    '  - Each row states the round that is open, beside the title of the epic.',
    '',
    '### M2: A finished epic leaves the queue',
    '',
    '#### D2.1: The queue holds only epics that are still in planning',
    '',
    '- Acceptance criteria:',
    '  - An epic at planning complete is not named in the queue.',
    '',
  ].join('\n'),
}

export function commentRepliesFor(prompt) {
  const threadIds = [...prompt.matchAll(THREAD_HEADING)].map((matched) => matched[1])
  return {
    replies: threadIds.map((threadId) => ({
      threadId,
      body: `About ${threadId}: the sentence you quoted is the one that decides how the row reads, so the document keeps it and states the round beside the title.`,
    })),
  }
}
