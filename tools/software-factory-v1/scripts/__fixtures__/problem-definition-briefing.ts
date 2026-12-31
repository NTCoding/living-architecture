import { ANSWERS_SENT } from '../stage-draft-fixtures'
import type { StageFollowUpBriefing, StageContext } from '../stage-writing'

const STAGE_RULES = ['# problem-definition', '', '### W1 — Who', 'The people affected.'].join('\n')

export const FOUR_OPENING_QUESTIONS = {
  questions: [
    { id: 'board-reader', question: 'Who opens the board first?', why: 'The draft names them.' },
    { id: 'what-wrong', question: 'What goes wrong there?', why: 'The draft names the problem.' },
    { id: 'where-shown', question: 'Where do they see it?', why: 'The draft names the place.' },
    { id: 'why-cost', question: 'What does it cost them?', why: 'The draft names the impact.' },
  ],
}

export function problemDefinitionBriefing(): StageContext {
  return {
    stage: 'problem-definition',
    stageRules: STAGE_RULES,
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once, so the one that needs work is lost.',
  }
}

export const TWO_FOLLOW_UPS = {
  questions: [
    {
      id: 'who-signs-off',
      question:
        'You wrote “The maintainer, and nobody else”. Who signs off on a change they ask for?',
      why: 'The draft names who can say yes.',
    },
    {
      id: 'what-worst',
      question: 'You said “Nothing says which epic waits on me”. What is the worst that happens?',
      why: 'The draft sizes the consequence.',
    },
  ],
}

export function problemDefinitionFollowUpBriefing(): StageFollowUpBriefing {
  return {
    stage: 'problem-definition',
    stageRules: STAGE_RULES,
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once, so the one that needs work is lost.',
    answeredQuestions: ANSWERS_SENT,
  }
}
