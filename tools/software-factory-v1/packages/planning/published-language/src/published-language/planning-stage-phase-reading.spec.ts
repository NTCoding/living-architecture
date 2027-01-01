import { describe, expect, it } from 'vitest'
import {
  PLANNING_REQUEST_NAMES,
  PLANNING_REQUESTS,
  PlanningStagePhaseReading,
} from './planning-stage-phase-reading'

describe('PLANNING_REQUEST_NAMES', () => {
  it('has a name for every request', () => {
    expect(PLANNING_REQUESTS.map((request) => PLANNING_REQUEST_NAMES[request])).toStrictEqual([
      'Questions for you',
      'Ready for your review',
    ])
  })
})

describe('PlanningStagePhaseReading', () => {
  it.each([
    { situation: 'there is no phase', phase: undefined, request: undefined },
    { situation: 'a draft exists', phase: { status: 'drafting' }, request: 'review' },
    {
      situation: 'the agent has questions',
      phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
      request: 'questions',
    },
    {
      situation: 'the agent prepares the stage',
      phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' },
      request: undefined,
    },
  ] as const)('needs $request from the person when $situation', ({ phase, request }) => {
    expect(PlanningStagePhaseReading.fromPhase(phase).requestToPerson()).toBe(request)
  })
})
