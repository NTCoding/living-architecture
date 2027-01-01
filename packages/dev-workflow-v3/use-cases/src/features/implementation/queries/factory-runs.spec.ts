import { describe, expect, it } from 'vitest'
import { FactoryRuns } from './factory-runs'

const running = {
  runId: 'issue-600',
  status: 'running',
  createdAt: '2026-10-18T10:00:00.000Z',
  suspendPayload: null,
}

const waiting = { ...running, status: 'suspended' }

function statusesOf(
  saved: Parameters<typeof FactoryRuns.from>[0],
  isWorkedOn: (number: number) => boolean,
): readonly (readonly [string, string])[] {
  return FactoryRuns.from(saved, isWorkedOn).runs.map(({ runId, status }) => [runId, status])
}

describe('FactoryRuns', () => {
  it('shows a run as running while a process works on it', () => {
    expect(statusesOf([running], (number) => number === 600)).toStrictEqual([
      ['issue-600', 'running'],
    ])
  })

  it('shows a run as stopped when its process is gone', () => {
    expect(statusesOf([running], () => false)).toStrictEqual([['issue-600', 'stopped']])
  })

  it('shows an older attempt as stopped while a process works on the newest one', () => {
    const newest = { ...running, runId: 'issue-600-2', createdAt: '2026-10-19T10:00:00.000Z' }

    expect(statusesOf([running, newest], () => true)).toStrictEqual([
      ['issue-600', 'stopped'],
      ['issue-600-2', 'running'],
    ])
  })

  it('does not judge a run that the factory did not start', () => {
    expect(statusesOf([{ ...running, runId: '3f0c' }], () => false)).toStrictEqual([
      ['3f0c', 'running'],
    ])
  })

  it.each([
    ['waits', waiting],
    ['lost its process', running],
    ['waits outside the factory', { ...waiting, runId: '3f0c' }],
  ])('lists a run that %s for the person', (_label, run) => {
    expect(FactoryRuns.from([run], () => false).waiting().runs).toHaveLength(1)
  })

  it.each([
    ['finished', [{ ...running, status: 'success' }]],
    ['waits but has a newer attempt', [waiting, { ...running, runId: 'issue-600-2' }]],
  ])('does not list a run that %s for the person', (_label, saved) => {
    const { runs } = FactoryRuns.from(saved, () => true).waiting()

    expect(runs).toStrictEqual([])
  })
})
