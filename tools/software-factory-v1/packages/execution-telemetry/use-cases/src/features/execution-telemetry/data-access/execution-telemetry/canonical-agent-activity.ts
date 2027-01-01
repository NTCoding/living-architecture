import type {
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
  ToolCallEntry,
  TranscriptMessage,
} from '@software-factory/execution-telemetry-published-language'

/** @riviere-role data-access-model */
export interface AgentActivityFixtures {
  readonly spansByRun: Readonly<Record<string, RunSpansAndTokens>>
  readonly toolCallsByRun: Readonly<Record<string, RunToolCalls>>
  readonly transcriptsByRun: Readonly<Record<string, RunTranscripts>>
}

type ToolUse = readonly [at: string, toolName: string, durationMs: number, subject?: string]
type Words = readonly [at: string, agentId: string, content: string]

function toolCallsOf(runId: string, uses: readonly ToolUse[]): RunToolCalls {
  return {
    runId,
    totalCalls: uses.length,
    calls: uses.map(
      ([at, toolName, durationMs, subject], position): ToolCallEntry => ({
        index: position + 1,
        toolName,
        durationMs,
        startedAt: `2026-11-28T${at}.000Z`,
        ...(subject === undefined ? {} : { subject }),
      }),
    ),
  }
}

function transcriptsOf(runId: string, words: readonly Words[]): RunTranscripts {
  return {
    runId,
    messages: words.map(
      ([at, agentId, content]): TranscriptMessage => ({
        agentId,
        role: 'assistant',
        content,
        createdAt: `2026-11-28T${at}.000Z`,
      }),
    ),
  }
}

/**
 * What the agents of every started test run did.
 *
 * @riviere-role data-access-storage
 */
export function canonicalAgentActivity(): AgentActivityFixtures {
  const spansByRun: AgentActivityFixtures['spansByRun'] = {
    'run-409': {
      runId: 'run-409',
      totalTokens: 157300,
      spans: [
        {
          spanId: 'sp-1',
          name: 'planner.draft-plan',
          durationSeconds: 120,
          tokensUsed: 101300,
          detail: '2m 0s (101.3k tok)',
        },
        {
          spanId: 'sp-2',
          name: 'code-review.generate',
          durationSeconds: 228,
          tokensUsed: 24200,
          detail: '3m 48s (24.2k tok)',
        },
        {
          spanId: 'sp-3',
          name: 'implementer.address-feedback',
          durationSeconds: 260,
          tokensUsed: 31800,
          detail: '4m 20s (31.8k tok)',
        },
      ],
    },
    'run-410': {
      runId: 'run-410',
      totalTokens: 2864900,
      spans: [
        {
          spanId: 'sp-410-1',
          name: 'planner.draft-plan',
          durationSeconds: 95,
          tokensUsed: 118400,
          detail: '1m 35s (118.4k tok)',
        },
        {
          spanId: 'sp-410-2',
          name: 'implementer.implement-plan',
          durationSeconds: 340,
          tokensUsed: 2746500,
          detail: '5m 40s (2.7m tok)',
        },
      ],
    },
    'run-411': {
      runId: 'run-411',
      totalTokens: 2073200,
      spans: [
        {
          spanId: 'sp-411-1',
          name: 'planner.draft-plan',
          durationSeconds: 115,
          tokensUsed: 131200,
          detail: '1m 55s (131.2k tok)',
        },
        {
          spanId: 'sp-411-2',
          name: 'implementer.implement-plan',
          durationSeconds: 570,
          tokensUsed: 1942000,
          detail: '9m 30s (1.9m tok)',
        },
      ],
    },
    'run-407': {
      runId: 'run-407',
      totalTokens: 2710700,
      spans: [
        {
          spanId: 'sp-407-1',
          name: 'planner.draft-plan',
          durationSeconds: 110,
          tokensUsed: 97300,
          detail: '1m 50s (97.3k tok)',
        },
        {
          spanId: 'sp-407-2',
          name: 'implementer.implement-plan',
          durationSeconds: 430,
          tokensUsed: 2210800,
          detail: '7m 10s (2.2m tok)',
        },
        {
          spanId: 'sp-407-3',
          name: 'code-review.review',
          durationSeconds: 148,
          tokensUsed: 402600,
          detail: '2m 28s (402.6k tok)',
        },
      ],
    },
    'run-503': {
      runId: 'run-503',
      totalTokens: 1793100,
      spans: [
        {
          spanId: 'sp-503-1',
          name: 'planner.draft-plan',
          durationSeconds: 95,
          tokensUsed: 104900,
          detail: '1m 35s (104.9k tok)',
        },
        {
          spanId: 'sp-503-2',
          name: 'implementer.implement-plan',
          durationSeconds: 340,
          tokensUsed: 1688200,
          detail: '5m 40s (1.7m tok)',
        },
      ],
    },
  }

  const toolCallsByRun: AgentActivityFixtures['toolCallsByRun'] = {
    'run-409': toolCallsOf('run-409', [
      [
        '11:19:10',
        'read_file',
        18,
        'packages/riviere-extract-ts/use-cases/src/features/workflow/data-access/riviere-project/riviere-project-repository.ts',
      ],
      [
        '11:20:30',
        'edit_file',
        9,
        'packages/riviere-extract-ts/use-cases/src/features/workflow/data-access/riviere-project/riviere-project-repository.ts',
      ],
      ['11:22:00', 'execute_command', 41000, 'pnpm nx test riviere-extract-ts-use-cases'],
      ['11:29:40', 'read_file', 12, 'apps/cli/src/features/workflow/entrypoint/run/run.ts'],
    ]),
    'run-410': toolCallsOf('run-410', [
      [
        '11:16:20',
        'read_file',
        12,
        'packages/riviere-extract-ts/use-cases/src/features/workflow/commands/run-workflow.ts',
      ],
      ['11:16:50', 'grep', 41, 'stage finished'],
      ['11:17:30', 'read_file', 9, 'apps/cli/src/infra/cli/presentation/workflow-progress.ts'],
      ['11:18:40', 'write_file', 6, 'apps/cli/src/infra/cli/presentation/stage-log.ts'],
      ['11:19:10', 'execute_command', 18400, 'pnpm nx typecheck riviere-cli'],
      [
        '11:20:30',
        'edit_file',
        7,
        'packages/riviere-extract-ts/use-cases/src/features/workflow/commands/run-workflow.ts',
      ],
      ['11:21:30', 'execute_command', 22100, 'pnpm nx test riviere-cli'],
    ]),
    'run-411': toolCallsOf('run-411', [
      [
        '11:08:40',
        'read_file',
        11,
        'packages/riviere-extract-ts/use-cases/src/features/workflow/commands/run-workflow.ts',
      ],
      ['11:09:10', 'read_file', 14, '.riviere/snapshots/nightly.json'],
      ['11:09:30', 'grep', 38, 'snapshot'],
      ['11:11:00', 'execute_command', 9200, 'pnpm nx typecheck riviere-extract-ts-use-cases'],
      [
        '11:12:20',
        'write_file',
        5,
        'packages/riviere-extract-ts/use-cases/src/features/workflow/data-access/workflow-snapshot/workflow-snapshot-repository.ts',
      ],
      ['11:13:30', 'execute_command', 16800, 'pnpm nx test riviere-extract-ts-use-cases'],
      ['11:15:00', 'ask_user', 140],
    ]),
    'run-407': toolCallsOf('run-407', [
      ['10:33:10', 'grep', 52, 'ExtractionProject'],
      ['10:33:40', 'read_file', 13, 'packages/riviere-extract-ts/domain-model/src/index.ts'],
      [
        '10:35:10',
        'execute_command',
        8,
        'git rm packages/riviere-extract-ts/domain-model/src/domain/extraction-project.ts',
      ],
      [
        '10:36:00',
        'execute_command',
        31200,
        'pnpm nx run-many -t test -p riviere-extract-ts-domain-model',
      ],
      [
        '10:37:20',
        'execute_command',
        5400,
        'git commit -m "refactor(riviere-extract-ts): retire ExtractionProject"',
      ],
    ]),
    'run-503': toolCallsOf('run-503', [
      ['10:08:10', 'read_file', 16, 'apps/web/src/features/epic-workspace/epic-workspace-page.tsx'],
      ['10:08:30', 'read_file', 12, 'apps/web/src/features/epic-workspace/comment-margin.tsx'],
      ['10:10:10', 'write_file', 7, 'apps/web/src/features/epic-workspace/markdown-canvas.tsx'],
      ['10:12:00', 'execute_command', 14300, 'pnpm nx test @software-factory/web'],
      ['10:13:40', 'edit_file', 5, 'apps/web/src/features/epic-workspace/markdown-canvas.tsx'],
    ]),
  }

  const transcriptsByRun: AgentActivityFixtures['transcriptsByRun'] = {
    'run-409': transcriptsOf('run-409', [
      [
        '11:17:00',
        'code-review',
        'riviere-project-repository.ts:84: a name that starts with a hyphen is read as an option.',
      ],
      [
        '11:18:00',
        'task-check',
        'Two acceptance criteria have no test: an unknown name, and a file that is not valid JSON.',
      ],
      ['11:25:00', 'implementer', 'The 3 findings are fixed, and all tests pass.'],
      ['11:28:00', 'bug-scanner', 'Approved. The fixes add no new problem.'],
      [
        '11:29:00',
        'architecture-review',
        'Approved. The repository loads the workflow, and the command only calls it.',
      ],
    ]),
    'run-410': transcriptsOf('run-410', [
      [
        '11:15:00',
        'planner',
        'The log has 3 parts: the line that a stage writes, the place where the runner calls it, and the JSON reporter.',
      ],
      [
        '11:17:00',
        'implementer',
        'I read how the runner goes through its stages. I start with the line that a stage writes.',
      ],
      [
        '11:20:00',
        'implementer',
        'The start and end lines work for extract and link. Next are validate and write.',
      ],
      [
        '11:21:00',
        'implementer',
        '2 tests fail, because they compare the output of the command word for word. I am changing them to the new lines.',
      ],
    ]),
    'run-411': transcriptsOf('run-411', [
      [
        '11:08:00',
        'planner',
        'A snapshot is written after each stage. The next run reads the newest one that fits the configuration.',
      ],
      [
        '11:13:00',
        'implementer',
        'The snapshot is written after extract and after link, and the tests pass.',
      ],
      [
        '11:15:00',
        'implementer',
        "3 old snapshot files don't contain the stage. I asked whether I can delete them.",
      ],
    ]),
    'run-407': transcriptsOf('run-407', [
      ['10:38:00', 'implementer', 'The 3 findings are fixed, and all tests pass.'],
      [
        '10:42:00',
        'code-review',
        'extraction-demo.ts:12: this file still imports ExtractionProject.',
      ],
      [
        '10:45:00',
        'implementer',
        'I removed the last import of ExtractionProject, in the demo application.',
      ],
      ['10:49:00', 'code-review', 'Approved. Every caller uses RiviereProject.'],
    ]),
    'run-503': transcriptsOf('run-503', [
      [
        '10:06:00',
        'planner',
        'The editor comes first. The comments beside it need the positions that the editor gives them.',
      ],
      [
        '10:13:00',
        'implementer',
        'The editor saves Markdown without changing it. I am adding the comments beside the text now.',
      ],
    ]),
  }

  return { spansByRun, toolCallsByRun, transcriptsByRun }
}
