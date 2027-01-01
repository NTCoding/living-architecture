import { writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import {
  agentSpan,
  removeSandboxes,
  SandboxDatabase,
  stepSpan,
  toolCallSpan,
  workflowRunSpan,
} from './__fixtures__/mastra-sqlite-sandbox'
import { MastraRowParseError } from './mastra-rows'
import { MastraSqliteClient } from './mastra-sqlite-client'
import { MastraSqliteReadError } from './mastra-sqlite-read-error'

afterEach(removeSandboxes)

const RUN = {
  runId: 'issue-501-35',
  createdAt: '2026-10-26T19:00:00.000Z',
  updatedAt: '2026-10-26T19:30:00.000Z',
} as const

const WINDOW = {
  from: RUN.createdAt,
  to: RUN.updatedAt,
  threadPrefixes: ['issue-501-'],
} as const

describe('MastraSqliteClient', () => {
  it('finds no workflow runs when the database file does not exist', () => {
    const sandbox = new SandboxDatabase()

    expect(sandbox.client.listWorkflowRuns('start-implementation')).toStrictEqual([])
  })

  it('finds no workflow runs while Mastra still creates its tables', () => {
    const sandbox = new SandboxDatabase()
    const database = new DatabaseSync(sandbox.path)
    database.exec('create table mastra_workflow_snapshot (run_id text)')
    database.close()

    expect(sandbox.client.listWorkflowRuns('start-implementation')).toStrictEqual([])
  })

  it('lists the newest workflow run first', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [{ ...RUN, runId: 'issue-501-34', createdAt: '2026-10-26T18:00:00.000Z' }, RUN],
      [],
      [],
    )

    const runs = sandbox.client.listWorkflowRuns('start-implementation')

    expect(runs.map((run) => run.runId)).toStrictEqual(['issue-501-35', 'issue-501-34'])
  })

  it('reads the end of a workflow run from its workflow run span', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed([RUN], [workflowRunSpan(RUN.runId, RUN.createdAt, RUN.updatedAt)], [])

    const runs = sandbox.client.listWorkflowRuns('start-implementation')

    expect(runs.map((run) => run.endedAt)).toStrictEqual([RUN.updatedAt])
  })

  it('throws a read error for the state of a workflow run that was not recorded', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed([], [], [])

    expect(() =>
      sandbox.client.readWorkflowRunState({
        workflowName: 'start-implementation',
        runId: RUN.runId,
      }),
    ).toThrow('The run issue-501-35 is not in the database.')
  })

  it('reads the state of a workflow run from its snapshot', () => {
    const sandbox = new SandboxDatabase()
    const suspendPayload = { kind: 'question', question: 'Which port?' }
    sandbox.seed(
      [
        {
          ...RUN,
          snapshot: {
            status: 'suspended',
            context: {
              input: { model: 'provider/model' },
              'review-cycle': { status: 'suspended', suspendPayload },
            },
          },
        },
      ],
      [],
      [],
    )

    expect(
      sandbox.client.readWorkflowRunState({
        workflowName: 'start-implementation',
        runId: RUN.runId,
      }),
    ).toStrictEqual({
      status: 'suspended',
      errorMessage: null,
      input: { model: 'provider/model' },
      suspendPayload,
      resumed: null,
    })
  })

  it('reads the reply that a running step works on', () => {
    const sandbox = new SandboxDatabase()
    const resumed = {
      suspendPayload: { kind: 'question' },
      resumePayload: { kind: 'answer', answer: 'Use 4322.' },
      resumedAt: 1_761_505_200_000,
    }
    sandbox.seed(
      [
        {
          ...RUN,
          snapshot: {
            status: 'running',
            context: {
              'draft-plan': { status: 'running' },
              implement: { status: 'running', ...resumed },
            },
          },
        },
      ],
      [],
      [],
    )

    const state = sandbox.client.readWorkflowRunState({
      workflowName: 'start-implementation',
      runId: RUN.runId,
    })

    expect(state.resumed).toStrictEqual(resumed)
  })

  it.each([
    { field: 'branch', expected: 'issue-501-newest' },
    { field: 'title', expected: 'Add a list' },
    { field: 'missing', expected: null },
  ])('reads $expected as the newest output field $field', ({ field, expected }) => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [
        {
          ...RUN,
          snapshot: {
            context: {
              input: { branch: 'main' },
              push: { status: 'success', endedAt: 30, output: { branch: 'issue-501-newest' } },
              load: {
                status: 'success',
                endedAt: 10,
                output: { branch: 'x', title: 'Add a list' },
              },
              reply: { status: 'success', endedAt: 40, output: [{ branch: 'y' }] },
              wait: { status: 'running' },
            },
          },
        },
      ],
      [],
      [],
    )

    expect(
      sandbox.client.readNewestOutputField(
        { workflowName: 'start-implementation', runId: RUN.runId },
        field,
      ),
    ).toBe(expected)
  })

  it('reads the newest tool call in a window with what the tool got', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [],
      [
        toolCallSpan('t1', 'grep', '2026-10-26T19:01:00.000Z', null),
        toolCallSpan('t2', 'read', '2026-10-26T19:02:00.000Z', null, { path: 'src/query.ts' }),
        toolCallSpan('t3', 'read', '2026-10-26T19:45:00.000Z', null),
      ],
      [],
    )

    expect(sandbox.client.readNewestSpanInWindow('tool_call', WINDOW)).toMatchObject({
      spanId: 't2',
      input: { path: 'src/query.ts' },
    })
  })

  it('lists the output of each given step that already started', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [
        {
          ...RUN,
          snapshot: {
            context: {
              input: { model: 'provider/model' },
              build: { status: 'success', output: { files: 3 } },
              'write-title': { status: 'success', output: 'Add a list' },
              publish: { status: 'running' },
              clean: { status: 'success', output: {} },
            },
          },
        },
      ],
      [],
      [],
    )

    const steps = sandbox.client.listStepOutputs(
      { workflowName: 'start-implementation', runId: RUN.runId },
      ['build', 'write-title', 'publish', 'notify'],
    )

    expect(steps).toStrictEqual([
      { stepName: 'build', output: { files: 3 } },
      { stepName: 'write-title', output: 'Add a list' },
      { stepName: 'publish', output: null },
    ])
  })

  it('lists the output of a step that ended before the snapshot has it', () => {
    const sandbox = new SandboxDatabase()
    const running = { status: 'running' }
    sandbox.seed(
      [{ ...RUN, snapshot: { context: { review: running, scan: running } } }],
      [
        {
          ...stepSpan(RUN.runId, 's1', 'review', RUN.createdAt, RUN.updatedAt),
          output: '{"findings":[]}',
        },
        {
          ...stepSpan(RUN.runId, 's2', 'scan', RUN.createdAt, RUN.updatedAt),
          output: '{"findings":[]}',
        },
        stepSpan(RUN.runId, 's3', 'scan', RUN.updatedAt, null),
      ],
      [],
    )

    const steps = sandbox.client.listStepOutputs(
      { workflowName: 'start-implementation', runId: RUN.runId },
      ['review', 'scan'],
    )

    expect(steps).toStrictEqual([
      { stepName: 'review', output: { findings: [] } },
      { stepName: 'scan', output: null },
    ])
  })

  it('lists only the workflow steps of the given run', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [],
      [
        stepSpan(RUN.runId, 's1', 'implement', RUN.createdAt, null),
        stepSpan('issue-502-1', 's2', 'implement', RUN.createdAt, null),
      ],
      [],
    )

    const steps = sandbox.client.listSpansOfRun('workflow_step', RUN.runId)

    expect(steps.map((step) => step.spanId)).toStrictEqual(['s1'])
  })

  it('counts zero tokens for a model call without token usage', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [],
      [
        agentSpan('a1', 'planner', RUN.createdAt, null),
        {
          spanId: 'a1-model',
          parentSpanId: 'a1',
          spanType: 'model_generation',
          name: "llm: 'model'",
          startedAt: RUN.createdAt,
        },
      ],
      [],
    )

    expect(sandbox.client.listAgentTokensInWindow(WINDOW)).toStrictEqual([
      { agentRunName: "agent run: 'planner'", tokensUsed: 0 },
    ])
  })

  it('counts the tokens of the finished steps while the agent is still working', () => {
    const sandbox = new SandboxDatabase()
    const step = (spanId: string, usage?: { inputTokens: number; outputTokens: number }) => ({
      spanId,
      parentSpanId: 'a1-model',
      spanType: 'model_step',
      name: 'step',
      attributes: JSON.stringify({ usage }),
      startedAt: RUN.createdAt,
    })
    sandbox.seed(
      [],
      [
        agentSpan('a1', 'implementer', RUN.createdAt, null),
        {
          spanId: 'a1-model',
          parentSpanId: 'a1',
          spanType: 'model_generation',
          name: "llm: 'model'",
          startedAt: RUN.createdAt,
        },
        step('a1-step-1', { inputTokens: 100, outputTokens: 20 }),
        step('a1-step-2', { inputTokens: 200, outputTokens: 30 }),
        step('a1-step-3'),
      ],
      [],
    )

    expect(sandbox.client.listAgentTokensInWindow(WINDOW)).toStrictEqual([
      { agentRunName: "agent run: 'implementer'", tokensUsed: 350 },
    ])
  })

  it('lists a message of a thread with 2 agent runs once', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [],
      [
        agentSpan('a1', 'planner', RUN.createdAt, null),
        agentSpan('a2', 'planner', RUN.updatedAt, null),
      ],
      [
        {
          id: 'm1',
          threadId: 'issue-501-planner',
          role: 'user',
          type: 'text',
          content: 'Plan it.',
          createdAt: RUN.createdAt,
        },
      ],
    )

    const messages = sandbox.client.listMessagesInWindow(WINDOW)

    expect(messages.map((message) => message.messageId)).toStrictEqual(['m1'])
  })

  it('throws a parse error for a workflow run row without a run id', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed([{ ...RUN, runId: '' }], [], [])

    expect(() => sandbox.client.listWorkflowRuns('start-implementation')).toThrow(
      MastraRowParseError,
    )
  })

  it('throws a read error when the database file is not a SQLite database', () => {
    const sandbox = new SandboxDatabase()
    writeFileSync(sandbox.path, 'this is not sqlite')

    expect(() => sandbox.client.listWorkflowRuns('start-implementation')).toThrow(
      MastraSqliteReadError,
    )
  })

  it('throws a read error when the database path is a directory', () => {
    const client = new MastraSqliteClient(new SandboxDatabase().directory)

    expect(() => client.listWorkflowRuns('start-implementation')).toThrow(MastraSqliteReadError)
  })

  it('opens the database again after it was closed twice', () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed([RUN], [], [])

    sandbox.client.listWorkflowRuns('start-implementation')
    sandbox.client.close()
    sandbox.client.close()

    expect(sandbox.client.listWorkflowRuns('start-implementation')).toHaveLength(1)
  })
})
