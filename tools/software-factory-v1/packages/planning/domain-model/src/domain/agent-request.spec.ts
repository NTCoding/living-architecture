import { AGENT_REQUEST_JOBS } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { AgentRequest } from '../index'

describe('AgentRequest', () => {
  it('has the job and the stage of the epic event it was made from', () => {
    const request = AgentRequest.fromEpicEvent({ job: 'answers-sent', stage: 'prd' })

    expect(request.toSnapshot()).toStrictEqual({ job: 'answers-sent', stage: 'prd' })
  })

  it('has the same snapshot after it is read from one', () => {
    const snapshot = { job: 'comment-raised', stage: 'prd' } as const

    expect(AgentRequest.fromSnapshot(snapshot).toSnapshot()).toStrictEqual(snapshot)
  })

  it('asks for stage work only with the jobs stage-moved and answers-sent', () => {
    const jobs = AGENT_REQUEST_JOBS.filter((job) =>
      AgentRequest.fromEpicEvent({ job, stage: 'prd' }).asksForStageWork(),
    )

    expect(jobs).toStrictEqual(['stage-moved', 'answers-sent'])
  })
})
