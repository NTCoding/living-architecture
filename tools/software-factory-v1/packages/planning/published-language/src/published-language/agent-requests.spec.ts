import { describe, expect, it } from 'vitest'
import { parseAgentRequest, parseAgentRequestsFile } from '../index'

describe('parseAgentRequestsFile', () => {
  it('parses a request for each of the four jobs the agent acts on', () => {
    const jobs = ['stage-moved', 'answers-sent', 'comment-raised', 'agent-notified'] as const

    const parsed = jobs.map((job) => parseAgentRequest({ job, stage: 'prd' }))

    expect(parsed.every((entry) => entry.success)).toBe(true)
  })

  it('parses each job-stage entry inside a requests file', () => {
    const parsed = parseAgentRequestsFile({
      requests: [
        { job: 'answers-sent', stage: 'prd' },
        { job: 'comment-raised', stage: 'architecture' },
      ],
    })

    expect(parsed.success && parsed.data.requests).toStrictEqual([
      { job: 'answers-sent', stage: 'prd' },
      { job: 'comment-raised', stage: 'architecture' },
    ])
  })

  it('reads a file that holds no entries as no requests', () => {
    const parsed = parseAgentRequestsFile({ requests: [] })

    expect(parsed.success && parsed.data.requests).toStrictEqual([])
  })

  it('rejects a job name the code does not act on', () => {
    const parsed = parseAgentRequestsFile({
      requests: [{ job: 'sing-a-song', stage: 'prd' }],
    })

    expect(parsed.success).toBe(false)
    expect(parsed.success ? [] : parsed.issues).toStrictEqual([
      'requests.0.job: Invalid option: expected one of "stage-moved"|"answers-sent"|"comment-raised"|"agent-notified"',
    ])
  })

  it('rejects a stage the code does not know', () => {
    const parsed = parseAgentRequest({ job: 'answers-sent', stage: 'not-a-stage' })

    expect(parsed.success).toBe(false)
    expect(parsed.success ? [] : parsed.issues).toHaveLength(1)
  })

  it('rejects a file with no request list', () => {
    const parsed = parseAgentRequestsFile({
      entries: [{ job: 'answers-sent', stage: 'prd' }],
    })

    expect(parsed.success).toBe(false)
    expect(parsed.success ? [] : parsed.issues).toStrictEqual([
      'requests: Invalid input: expected array, received undefined',
    ])
  })

  it('rejects a file that is not an object', () => {
    const parsed = parseAgentRequestsFile([])

    expect(parsed.success).toBe(false)
  })
})
