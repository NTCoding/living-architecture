import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { appendToRunLog } from './run-log'

const outcome = {
  workflowId: 'start-implementation',
  runId: 'issue-600',
  status: 'failed',
  message: 'gh rejected the push.\nTry again.',
}

function linesFor(...outcomes: readonly Parameters<typeof appendToRunLog>[1][]) {
  const directory = join(mkdtempSync(join(tmpdir(), 'factory-log-')), 'logs')
  for (const each of outcomes) appendToRunLog(directory, each)
  return readFileSync(join(directory, 'runs.log'), 'utf8').trimEnd().split('\n')
}

describe('appendToRunLog', () => {
  it('writes the outcome on one line', () => {
    expect(linesFor(outcome)[0]).toMatch(
      /^\S+Z start-implementation issue-600 failed gh rejected the push\.\\nTry again\.$/,
    )
  })

  it('keeps the earlier outcomes', () => {
    expect(linesFor(outcome, outcome)).toHaveLength(2)
  })
})
