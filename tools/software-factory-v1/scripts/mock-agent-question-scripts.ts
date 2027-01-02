import type { PlanningQuestion, PlanningStage } from '@software-factory/planning-published-language'

/**
 * The questions of the scripted agent in the sandbox. They are the same for every epic, because the
 * script can't read the epic. They follow the rules in `planning-stages/interviewing.md`: the person
 * never has to come up with the solution, so a question is about their day, their priorities or a
 * choice between options.
 */
const OPENING_ROUND = 1

export interface FollowUpTemplate {
  readonly id: string
  readonly quotes: string
  readonly ask: (quote: string) => string
  readonly why: string
}

export type StageQuestionScript =
  | { readonly asks: false }
  | {
      readonly asks: true
      readonly opening: readonly PlanningQuestion[]
      readonly followUps: readonly FollowUpTemplate[]
    }

const STAGE_QUESTION_SCRIPTS: Readonly<Record<PlanningStage, StageQuestionScript>> = {
  'problem-definition': {
    asks: true,
    opening: [
      {
        id: 'q-what',
        round: OPENING_ROUND,
        question: 'What goes wrong today?',
        why: 'The document starts with the problem.',
      },
      {
        id: 'q-who',
        round: OPENING_ROUND,
        question: 'Who is affected by the problem?',
        why: 'So I know who the epic is for.',
      },
      {
        id: 'q-when',
        round: OPENING_ROUND,
        question: 'When does it happen, and how often?',
        why: 'This shows how big the problem is.',
      },
      {
        id: 'q-why',
        round: OPENING_ROUND,
        question: 'What does it cost you, for example lost time or mistakes?',
        why: 'This shows how important it is to fix the problem.',
      },
    ],
    followUps: [
      {
        id: 'q-what-last-time',
        quotes: 'q-what',
        ask: (quote) => `You wrote “${quote}”. What did you do the last time this happened?`,
        why: 'The document also describes how you deal with the problem today.',
      },
      {
        id: 'q-who-else',
        quotes: 'q-who',
        ask: (quote) =>
          `You wrote “${quote}”. Does anybody else have extra work because of the problem?`,
        why: 'Somebody may have to clean up afterwards.',
      },
    ],
  },
  'solution-exploration': {
    asks: true,
    opening: [
      {
        id: 'q-better',
        round: OPENING_ROUND,
        question: 'What would be different for you if the problem was solved?',
        why: 'I compare every solution with your answer.',
      },
      {
        id: 'q-research',
        round: OPENING_ROUND,
        question: 'I’ll search for existing tools first. Do you already know one I should look at?',
        why: 'We may be able to copy an idea that works.',
      },
      {
        id: 'q-limits',
        round: OPENING_ROUND,
        question: 'Is there anything the solution must not change?',
        why: 'I leave out every solution that would change it.',
      },
      {
        id: 'q-failure',
        round: OPENING_ROUND,
        question: 'What would bother you most: a wrong result, a slow result or no result?',
        why: 'I check this risk first.',
      },
    ],
    followUps: [
      {
        id: 'q-better-option',
        quotes: 'q-better',
        ask: (quote) =>
          `You wrote “${quote}”. I can extend what you already have, or I can add something new next to it. I recommend extending what you have, because it’s less work. Which one do you prefer?`,
        why: 'The document describes the option that you choose.',
      },
      {
        id: 'q-failure-response',
        quotes: 'q-failure',
        ask: (quote) =>
          `You wrote “${quote}”. If it happens anyway, is a clear error message enough?`,
        why: 'The document also describes what you see when something goes wrong.',
      },
    ],
  },
  prd: {
    asks: true,
    opening: [
      {
        id: 'q-users',
        round: OPENING_ROUND,
        question: 'Who will use it first?',
        why: 'The first version is made for them.',
      },
      {
        id: 'q-essential',
        round: OPENING_ROUND,
        question: 'Which part of the solution do you need most?',
        why: 'It becomes the first requirement.',
      },
      {
        id: 'q-later',
        round: OPENING_ROUND,
        question: 'Which part can wait until later?',
        why: 'The first version stays small.',
      },
      {
        id: 'q-success',
        round: OPENING_ROUND,
        question: 'What will you look at to decide whether it works?',
        why: 'It becomes the success criterion.',
      },
    ],
    followUps: [
      {
        id: 'q-later-or-never',
        quotes: 'q-later',
        ask: (quote) => `You wrote “${quote}”. Will you probably need it one day, or not at all?`,
        why: 'The document lists what isn’t included.',
      },
      {
        id: 'q-success-example',
        quotes: 'q-success',
        ask: (quote) => `You wrote “${quote}”. Which result would be good enough?`,
        why: 'Somebody else has to be able to check it too.',
      },
    ],
  },
  architecture: {
    asks: true,
    opening: [
      {
        id: 'q-priority',
        round: OPENING_ROUND,
        question: 'What matters more to you: a small change now or code that’s easy to extend?',
        why: 'The two lead to different designs.',
      },
      {
        id: 'q-untouched',
        round: OPENING_ROUND,
        question: 'Which code must stay as it is, if any?',
        why: 'I design around it.',
      },
      {
        id: 'q-stored',
        round: OPENING_ROUND,
        question: 'Is it fine to save new data, or should I only use what we already save?',
        why: 'New data is more work to maintain.',
      },
      {
        id: 'q-error',
        round: OPENING_ROUND,
        question: 'When something fails, should it try again by itself or show the error first?',
        why: 'Both are possible.',
      },
    ],
    followUps: [
      {
        id: 'q-priority-place',
        quotes: 'q-priority',
        ask: (quote) =>
          `You wrote “${quote}”. The new code can go into an existing package or into a new one. I recommend an existing one, because less code changes. Which one do you prefer?`,
        why: 'This decides where the new code goes.',
      },
      {
        id: 'q-error-retry',
        quotes: 'q-error',
        ask: (quote) => `You wrote “${quote}”. How many times should it try before it gives up?`,
        why: 'I recommend 3 times.',
      },
    ],
  },
  dogfooding: {
    asks: true,
    opening: [
      {
        id: 'q-first',
        round: OPENING_ROUND,
        question: 'Which part would you use first on a normal day?',
        why: 'The test starts with this part.',
      },
      {
        id: 'q-worst',
        round: OPENING_ROUND,
        question: 'Which mistake would be the worst for a customer?',
        why: 'I add a check for it.',
      },
      {
        id: 'q-trusted',
        round: OPENING_ROUND,
        question: 'Which of our existing checks do you trust?',
        why: 'I can reuse them.',
      },
      {
        id: 'q-seen',
        round: OPENING_ROUND,
        question: 'What do you want to see with your own eyes before you ship it?',
        why: 'It becomes the last step of the test.',
      },
    ],
    followUps: [
      {
        id: 'q-first-steps',
        quotes: 'q-first',
        ask: (quote) => `You wrote “${quote}”. What do you usually do right after it?`,
        why: 'The test follows the same steps.',
      },
      {
        id: 'q-worst-noticed',
        quotes: 'q-worst',
        ask: (quote) => `You wrote “${quote}”. How would we notice it today?`,
        why: 'There may not be a check for it yet.',
      },
    ],
  },
  'delivery-planning': {
    asks: true,
    opening: [
      {
        id: 'q-first-result',
        round: OPENING_ROUND,
        question: 'Which result do you want to see first?',
        why: 'It becomes the first milestone.',
      },
      {
        id: 'q-next-result',
        round: OPENING_ROUND,
        question: 'Which result should come after the first one?',
        why: 'It becomes the second milestone.',
      },
      {
        id: 'q-last-result',
        round: OPENING_ROUND,
        question: 'Which part can we leave out if the work takes too long?',
        why: 'The agents build it last.',
      },
      {
        id: 'q-check',
        round: OPENING_ROUND,
        question: 'How do you usually check finished work?',
        why: 'Every ticket describes how to check it.',
      },
    ],
    followUps: [
      {
        id: 'q-first-result-check',
        quotes: 'q-first-result',
        ask: (quote) => `The first result is “${quote}”. What should you be able to do with it?`,
        why: 'The first ticket is done when you can do it.',
      },
      {
        id: 'q-next-result-check',
        quotes: 'q-next-result',
        ask: (quote) => `The next result is “${quote}”. What should you be able to do with it?`,
        why: 'The second ticket is done when you can do it.',
      },
    ],
  },
  'task-creation': { asks: false },
  'planning-complete': { asks: false },
}

export function stageQuestionScript(stage: PlanningStage): StageQuestionScript {
  return STAGE_QUESTION_SCRIPTS[stage]
}
