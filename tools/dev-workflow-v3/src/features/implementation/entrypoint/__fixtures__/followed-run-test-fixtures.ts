import { vi } from 'vitest'
import type { FollowRunResult } from '@living-architecture/dev-workflow-v3-use-cases/commands/follow-run'
import type { TextOutput } from '../../../../infra/cli/presentation/text-output'

export const waitingRun: FollowRunResult = {
  workflow: 'start-implementation',
  runId: 'issue-600',
  number: 600,
  ending: {
    kind: 'waiting',
    waitsFor: 'plan',
    text: '### 1. Do it',
    replies: ['approve', 'change'],
    refusal: null,
    seen: false,
  },
}

export const runOptions = [
  '--model',
  'zai/glm-5.3',
  '--observer-model',
  'zai/glm-5.3-flash',
  '--thinking',
  'low',
]

/** The parts of a command that follows a run. The written output is what the person sees. */
export function followingARun() {
  return {
    execute: vi.fn<(input: unknown) => Promise<FollowRunResult>>(async () => waitingRun),
    writeTextOutput: vi.fn<(output: TextOutput) => void>(),
  }
}
