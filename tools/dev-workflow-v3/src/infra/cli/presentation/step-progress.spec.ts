import { describe, expect, it } from 'vitest'
import { formatProgress } from './step-progress'

type Progress = Parameters<typeof formatProgress>[0]
type Step = Progress['groups'][number]['steps'][number]

const MINUTE = 60_000

const planned: Step = { id: 'draft-plan', status: 'success', startedAt: 0, endedAt: 12_000 }

function progress(steps: readonly Step[], at = 0, title: string | null = null): Progress {
  return { at, groups: [{ title, steps }] }
}

const nothing: Progress = { at: 0, groups: [] }

describe('formatProgress', () => {
  it('shows a step that ended with how long it took', () => {
    expect(formatProgress(nothing, progress([planned]))).toStrictEqual([
      '  ✓ draft-plan                   12s',
    ])
  })

  it('shows minutes for a long step', () => {
    const implemented = { ...planned, endedAt: 125_000 }

    expect(formatProgress(nothing, progress([implemented]))[0]).toMatch(/2m 05s$/)
  })

  it('shows a step only once', () => {
    expect(formatProgress(progress([planned]), progress([planned]))).toStrictEqual([])
  })

  it('leaves out a step that had nothing to do', () => {
    const withoutWork = { ...planned, endedAt: 3 }

    expect(formatProgress(nothing, progress([withoutWork]))).toStrictEqual([])
  })

  it('shows a step that failed at once', () => {
    const failed = { ...planned, status: 'failed', endedAt: 3 }

    expect(formatProgress(nothing, progress([failed]))).toStrictEqual([
      '  ✗ draft-plan                   0s',
    ])
  })

  it('shows a step again when it ran again', () => {
    const again = { ...planned, startedAt: 20_000, endedAt: 21_000 }

    expect(formatProgress(progress([planned]), progress([again]))).toHaveLength(1)
  })

  it('shows a step that stops to wait', () => {
    const waiting = { ...planned, status: 'suspended', endedAt: null }

    expect(formatProgress(nothing, progress([waiting], 3_000))).toStrictEqual([
      '  … draft-plan                   3s',
    ])
  })

  it('shows a step that failed', () => {
    expect(formatProgress(nothing, progress([{ ...planned, status: 'failed' }]))[0]).toContain(
      '✗ draft-plan',
    )
  })

  it('shows no time for a step that never started', () => {
    const skipped = { ...planned, status: 'skipped', startedAt: null, endedAt: null }

    expect(formatProgress(nothing, progress([skipped], 9_000))[0]).toMatch(/ 0s$/)
  })

  describe('for a step that is still running', () => {
    const running = { ...planned, status: 'running', endedAt: null }

    it('shows nothing before five minutes', () => {
      expect(
        formatProgress(progress([running], MINUTE), progress([running], 4 * MINUTE)),
      ).toStrictEqual([])
    })

    it('shows the step after every five minutes', () => {
      expect(
        formatProgress(progress([running], 9 * MINUTE), progress([running], 10 * MINUTE)),
      ).toStrictEqual(['  · draft-plan                   10m 00s'])
    })

    it('does not repeat the step in between', () => {
      expect(
        formatProgress(progress([running], 6 * MINUTE), progress([running], 7 * MINUTE)),
      ).toStrictEqual([])
    })
  })

  describe('for a review cycle', () => {
    const reviewed: Step = { ...planned, id: 'code-review' }

    it('starts with its title', () => {
      expect(formatProgress(nothing, progress([reviewed], 0, 'Review cycle 1'))).toStrictEqual([
        '  Review cycle 1',
        '    ✓ code-review                  12s',
      ])
    })

    it('shows the title only once', () => {
      const before = progress([reviewed], 0, 'Review cycle 1')
      const now = progress([reviewed, { ...planned, id: 'bug-scanner' }], 0, 'Review cycle 1')

      expect(formatProgress(before, now)).toStrictEqual(['    ✓ bug-scanner                  12s'])
    })

    it('shows the title with the first step that had work to do', () => {
      const withoutWork = { ...planned, id: 'bug-scanner', endedAt: 3 }
      const before = progress([withoutWork], 0, 'Review cycle 1')
      const now = progress([withoutWork, reviewed], 0, 'Review cycle 1')

      expect(formatProgress(before, now)).toStrictEqual([
        '  Review cycle 1',
        '    ✓ code-review                  12s',
      ])
    })

    it('shows nothing before its first step', () => {
      expect(formatProgress(nothing, progress([], 0, 'Review cycle 2'))).toStrictEqual([])
    })
  })
})
