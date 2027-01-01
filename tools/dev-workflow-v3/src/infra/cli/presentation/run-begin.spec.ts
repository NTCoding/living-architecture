import { describe, expect, it } from 'vitest'
import { formatRunBegin } from './run-begin'

const worker = { processId: 4711, now: new Date('2026-10-18T10:00:00.000Z') }

describe('formatRunBegin', () => {
  it.each([
    ['start', 'The run issue-600-2 has started.'],
    ['resume', 'The run issue-600-2 continues.'],
    ['restart', 'The run issue-600-2 continues after its process stopped.'],
  ] as const)('announces a run after %s in one line', (begin, sentence) => {
    expect(formatRunBegin('issue-600-2', begin, worker)).toStrictEqual({
      text: `${sentence} The process 4711 works on it from 2026-10-18T10:00:00.000Z.`,
      exitCode: 0,
    })
  })
})
