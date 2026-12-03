import type { PlanningQuestion, PlanningStage } from '@software-factory/planning-published-language'

/**
 * What the sandbox agent does instead of thinking. The approved flow says a stage opens on 4
 * questions that are always the same, and that the agent asks its follow-ups once it has read the
 * answers, so both rounds are written down here rather than invented per epic.
 */
const OPENING_ROUND = 1

export interface FollowUpTemplate {
  readonly id: string
  readonly quotes: string
  readonly ask: (quote: string) => string
  readonly why: string
}

/**
 * The block the stage opens with: what the agent made of the documents before it, which its four
 * questions then ask about. The quote is a phrase the person wrote in that earlier document.
 */
export interface FirstAttemptTemplate {
  readonly title: (quote: string) => string
  readonly lines: readonly string[]
}

export type StageQuestionScript =
  | { readonly asks: false }
  | {
      readonly asks: true
      readonly firstAttempt: FirstAttemptTemplate | undefined
      readonly opening: readonly PlanningQuestion[]
      readonly followUps: readonly FollowUpTemplate[]
    }

const STAGE_QUESTION_SCRIPTS: Readonly<Record<PlanningStage, StageQuestionScript>> = {
  'problem-definition': {
    asks: true,
    firstAttempt: undefined,
    opening: [
      {
        id: 'q-who',
        round: OPENING_ROUND,
        question: 'Who has this problem, and what do they do today instead?',
        why: 'The answer decides whether the problem is real, and for whom.',
      },
      {
        id: 'q-what',
        round: OPENING_ROUND,
        question: 'What exactly goes wrong, in the words of the person it happens to?',
        why: 'The draft has to name the problem the way the person feels it.',
      },
      {
        id: 'q-when',
        round: OPENING_ROUND,
        question: 'When does it happen, and how often?',
        why: 'A problem that happens twice a year is not worth a project.',
      },
      {
        id: 'q-why',
        round: OPENING_ROUND,
        question: 'Why does it matter enough to spend a stage of planning on it?',
        why: 'The draft says what changes for the person once it is fixed.',
      },
    ],
    followUps: [
      {
        id: 'q-who-signs-off',
        quotes: 'q-who',
        ask: (quote) => `You wrote “${quote}”. Who signs off on a change that person asks for?`,
        why: 'The draft names who can say yes, not only who is affected.',
      },
      {
        id: 'q-what-worst',
        quotes: 'q-what',
        ask: (quote) =>
          `You said “${quote}”. What is the worst thing that happens when it goes wrong?`,
        why: 'The draft has to size the consequence, not only describe the mistake.',
      },
    ],
  },
  'solution-exploration': {
    asks: true,
    firstAttempt: {
      title: (quote) => `Three options I would try, from “${quote}”`,
      lines: [
        'Show it where the person already looks, on the board they open first.',
        'Say it once, when it changes, in a message that carries the whole answer.',
        'Take the state away, so nobody has to read it at all.',
      ],
    },
    opening: [
      {
        id: 'q-options',
        round: OPENING_ROUND,
        question:
          'Which of these three is closest to what you had in mind? What is out of place in it?',
        why: 'The draft starts from the option you name, so it knows what to keep and what to change.',
      },
      {
        id: 'q-constraints',
        round: OPENING_ROUND,
        question: 'What must any of them work within, be that a team, a system or a date?',
        why: 'A concept that ignores its constraint is a wish, not a concept.',
      },
      {
        id: 'q-evidence',
        round: OPENING_ROUND,
        question: 'What have you already tried? What happened?',
        why: 'The draft starts from what is known rather than from what is hoped.',
      },
      {
        id: 'q-risks',
        round: OPENING_ROUND,
        question:
          'Which of these four would sink it: value, usability, feasibility or business viability?',
        why: 'The answer decides which option the draft recommends, and which risk it clears first.',
      },
    ],
    followUps: [
      {
        id: 'q-options-cheapest',
        quotes: 'q-options',
        ask: (quote) => `You listed “${quote}”. Which of them is the cheapest to throw away?`,
        why: 'The draft recommends the option whose failure costs least.',
      },
      {
        id: 'q-risks-evidence',
        quotes: 'q-risks',
        ask: (quote) => `You said “${quote}” worries you most. What would show it did not happen?`,
        why: 'Each risk in the draft comes with the evidence that clears it.',
      },
    ],
  },
  prd: {
    asks: true,
    firstAttempt: {
      title: (quote) => `One outcome and one scope, from “${quote}”`,
      lines: [
        'Outcome: the person who raised it can point at it being fixed, without asking anybody.',
        'Scope: the one workflow it happens in, and nothing beside it.',
      ],
    },
    opening: [
      {
        id: 'q-outcome',
        round: OPENING_ROUND,
        question:
          'Would the person who raised it recognise that outcome as the thing that is fixed?',
        why: 'The PRD is judged against that outcome.',
      },
      {
        id: 'q-scope',
        round: OPENING_ROUND,
        question: 'What is deliberately not in this?',
        why: 'The draft states what it leaves out, so nothing gets assumed.',
      },
      {
        id: 'q-users',
        round: OPENING_ROUND,
        question: 'Who uses it first? Who must never have to use it?',
        why: 'The requirements are written for the first user and against the second.',
      },
      {
        id: 'q-measure',
        round: OPENING_ROUND,
        question: 'How will you know it worked, without asking anybody how they feel?',
        why: 'The draft names a measure rather than an impression.',
      },
    ],
    followUps: [
      {
        id: 'q-outcome-check',
        quotes: 'q-outcome',
        ask: (quote) => `You want “${quote}”. How would somebody see that in a week?`,
        why: 'The draft turns the outcome into something checkable.',
      },
      {
        id: 'q-scope-later',
        quotes: 'q-scope',
        ask: (quote) => `You left out “${quote}”. What would have to be true to add it later?`,
        why: 'The draft says what would reopen the scope, so nobody reopens it by accident.',
      },
    ],
  },
  architecture: {
    asks: true,
    firstAttempt: {
      title: (quote) => `Where I would put the change, from “${quote}”`,
      lines: [
        'Where: a query in the planning use-cases, read by the board that shows the epic.',
        'Boundary: the board reads a state planning writes, and writes nothing back.',
      ],
    },
    opening: [
      {
        id: 'q-boundary',
        round: OPENING_ROUND,
        question: 'Which existing boundary does that break, if any?',
        why: 'The architecture draft names the subdomain and its ports from the answer.',
      },
      {
        id: 'q-failure',
        round: OPENING_ROUND,
        question: 'When it fails, what should the person see instead?',
        why: 'Every failure path in the draft starts from that answer.',
      },
      {
        id: 'q-ownership',
        round: OPENING_ROUND,
        question: 'Who owns the data? Who is allowed to change it?',
        why: 'The draft assigns each piece of state to exactly one owner.',
      },
      {
        id: 'q-shape',
        round: OPENING_ROUND,
        question: 'What does the shape of the code have to make obvious to the next reader?',
        why: 'The draft names the seams the code exposes, not the files it has.',
      },
    ],
    followUps: [
      {
        id: 'q-boundary-crossing',
        quotes: 'q-boundary',
        ask: (quote) => `You said “${quote}”. What crosses that boundary, and in which direction?`,
        why: 'The draft names every port in terms of what crosses it.',
      },
      {
        id: 'q-failure-retry',
        quotes: 'q-failure',
        ask: (quote) => `You want “${quote}” when it fails. Can the person retry from there?`,
        why: 'The failure paths in the draft say what the person can do next.',
      },
    ],
  },
  dogfooding: {
    asks: true,
    firstAttempt: {
      title: (quote) => `The first slice I would give you, from “${quote}”`,
      lines: [
        'First: the badge on the board, driven by the state the planning stage already writes.',
      ],
    },
    opening: [
      {
        id: 'q-first',
        round: OPENING_ROUND,
        question: 'Is that the part you want to use yourself first?',
        why: 'Dogfooding is written as the order you will use it in.',
      },
      {
        id: 'q-when',
        round: OPENING_ROUND,
        question: 'When will you use it? What will you do with what you find?',
        why: 'The draft says what happens to the findings, not only that you will look.',
      },
      {
        id: 'q-blocker',
        round: OPENING_ROUND,
        question: 'What would stop you from using it yourself?',
        why: 'Every answer here becomes a blocker the draft has to clear first.',
      },
      {
        id: 'q-signal',
        round: OPENING_ROUND,
        question: "What would tell you it's not ready yet?",
        why: 'The draft names the signal that sends the work back a stage.',
      },
    ],
    followUps: [
      {
        id: 'q-first-daily',
        quotes: 'q-first',
        ask: (quote) => `You want “${quote}” first. What will you do with it every day?`,
        why: 'The draft writes the dogfooding as a routine, not as one attempt.',
      },
      {
        id: 'q-blocker-first',
        quotes: 'q-blocker',
        ask: (quote) => `You said “${quote}” would stop you. What clears it before the first use?`,
        why: 'The draft puts that work ahead of everything else.',
      },
    ],
  },
  'delivery-planning': {
    asks: true,
    firstAttempt: {
      title: (quote) => `Two milestones I would plan, from “${quote}”`,
      lines: [
        'M1: the waiting state on the epic — read it, and write it when the stage moves.',
        'M2: the board badge — show it, with the one test that proves it agrees.',
      ],
    },
    opening: [
      {
        id: 'q-milestones',
        round: OPENING_ROUND,
        question: 'Does each of these milestones end at a point you could show somebody?',
        why: 'The delivery plan is a set of milestones with one outcome each.',
      },
      {
        id: 'q-acceptance',
        round: OPENING_ROUND,
        question: 'What has to be true for a milestone to count as done?',
        why: 'The draft writes that as the acceptance criteria of every deliverable.',
      },
      {
        id: 'q-order',
        round: OPENING_ROUND,
        question: 'Which of these must land before the others can start?',
        why: 'The plan orders the work by what unblocks the rest.',
      },
      {
        id: 'q-cut',
        round: OPENING_ROUND,
        question: 'What gets cut first if the plan runs long?',
        why: 'The draft says what goes before it says what stays.',
      },
    ],
    followUps: [
      {
        id: 'q-milestones-first',
        quotes: 'q-milestones',
        ask: (quote) => `You planned “${quote}”. Which one can be shown to somebody first?`,
        why: 'The first milestone in the draft is the first one that can be seen.',
      },
      {
        id: 'q-acceptance-tested',
        quotes: 'q-acceptance',
        ask: (quote) => `You said “${quote}” counts as done. How is that tested?`,
        why: 'Every acceptance criterion in the draft names how it is checked.',
      },
    ],
  },
  'task-creation': { asks: false },
  'planning-complete': { asks: false },
}

export function stageQuestionScript(stage: PlanningStage): StageQuestionScript {
  return STAGE_QUESTION_SCRIPTS[stage]
}
