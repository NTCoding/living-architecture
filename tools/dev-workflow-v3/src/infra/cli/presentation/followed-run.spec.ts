import { describe, expect, it } from 'vitest'
import { formatFollowedRun } from './followed-run'

type FollowedRun = Parameters<typeof formatFollowedRun>[0]
type Finished = Extract<FollowedRun['ending'], { readonly kind: 'finished' }>

const finished: Finished = {
  kind: 'finished',
  pullRequestUrl: 'https://github.test/pull/601',
  reviewerStatuses: { 'code-review': 'APPROVED', 'bug-scanner': 'OPEN_FEEDBACK' },
  limitReached: false,
  coderabbitStatus: 'reviewed',
  githubChecks: 'passed',
  openThreads: [],
  changesRequestedBy: [],
}

const failed = { kind: 'failed', reason: 'gh rejected the push' } as const

function shown(
  ending: FollowedRun['ending'],
  workflow: FollowedRun['workflow'] = 'start-implementation',
) {
  return formatFollowedRun({ workflow, runId: 'issue-600', number: 600, ending })
}

describe('formatFollowedRun', () => {
  describe('for a run that waits', () => {
    const waiting = {
      kind: 'waiting',
      waitsFor: 'plan',
      text: '### 1. Do it',
      replies: ['approve', 'change'],
      seen: false,
    } as const

    it('ends with the exit code for a wait', () => {
      expect(shown(waiting).exitCode).toBe(3)
    })

    it('shows what it waits for', () => {
      expect(shown(waiting).text).toContain('### 1. Do it')
    })

    it('does not repeat what the person just saw', () => {
      expect(shown({ ...waiting, seen: true }).text).not.toContain('### 1. Do it')
    })

    it('shows how to continue it', () => {
      expect(shown(waiting).text).toContain('pnpm factory resume 600 --approve')
    })
  })

  describe('for a run that failed', () => {
    it('ends with the exit code for a failure', () => {
      expect(shown(failed).exitCode).toBe(1)
    })

    it('returns the reason as an error', () => {
      expect(shown(failed)).toMatchObject({ error: 'gh rejected the push' })
    })

    it('shows which run failed', () => {
      expect(shown(failed).text).toContain('The run issue-600 failed.')
    })

    it('explains that a new start is a new attempt', () => {
      expect(shown(failed).text).toContain(
        'Then start again on the same issue. A new start is a new attempt on a new branch.',
      )
    })

    it('asks to repeat the command when the run had no branch of its own', () => {
      expect(shown(failed, 'review-pull-request').text).toContain('Then run the command again.')
    })
  })

  describe('for a run that finished', () => {
    it('ends with the exit code for success', () => {
      expect(shown(finished).exitCode).toBe(0)
    })

    it('shows where the pull request is', () => {
      expect(shown(finished).text).toContain('https://github.test/pull/601')
    })

    it('leaves the merge to the person', () => {
      expect(shown(finished).text).toContain('The factory never merges it.')
    })

    it('admits that the review cycle limit was reached', () => {
      expect(shown({ ...finished, limitReached: true }).text).toContain(
        'The review cycle limit was reached',
      )
    })

    it.each([
      ['not-reviewed', "CodeRabbit didn't review the pull request. Ask it for a review"],
      ['rate-limited', 'because it reached its rate limit'],
      ['skipped', 'The report on GitHub shows its reason'],
    ] as const)('explains a CodeRabbit status of %s', (coderabbitStatus, explanation) => {
      expect(shown({ ...finished, coderabbitStatus }).text).toContain(explanation)
    })

    it.each(['start-implementation', 'address-pull-request-feedback'] as const)(
      'says after %s that the checks on GitHub passed',
      (workflow) => {
        expect(shown(finished, workflow).text).toContain('All checks on GitHub passed.')
      },
    )

    it('admits that the person went on without the checks', () => {
      expect(shown({ ...finished, githubChecks: 'left-out' }).text).toContain(
        'Not all checks on GitHub passed. You decided to go on without them.',
      )
    })

    it('leaves the checks out when nobody waited for them', () => {
      expect(shown({ ...finished, githubChecks: null }).text).not.toContain('checks on GitHub')
    })

    it('leaves CodeRabbit out when it reviewed', () => {
      expect(shown(finished).text).not.toContain('CodeRabbit')
    })

    it('shows the verdict of every reviewer after a review', () => {
      expect(shown(finished, 'review-pull-request').text).toContain(
        'code-review: APPROVED\nbug-scanner: OPEN_FEEDBACK',
      )
    })

    it('confirms that the feedback was answered', () => {
      expect(shown(finished, 'address-pull-request-feedback').text).toContain(
        'All the open feedback has a response.',
      )
    })

    it('lists the threads that are still open', () => {
      const openThreads = ['https://github.test/pull/601#discussion_r1']

      expect(shown({ ...finished, openThreads }).text).toContain(
        'Threads that are still open:\n  https://github.test/pull/601#discussion_r1',
      )
    })

    it('lists who still requests changes', () => {
      expect(shown({ ...finished, changesRequestedBy: ['octocat'] }).text).toContain(
        'These reviewers still request changes: octocat',
      )
    })
  })
})
