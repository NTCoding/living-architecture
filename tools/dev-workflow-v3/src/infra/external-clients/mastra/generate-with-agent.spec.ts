import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createAgentGeneration,
  failedProviderRequestOf,
  type AgentGenerationRequest,
  type AgentGenerationResult,
  type AgentGenerationOptions,
  type GeneratingAgent,
} from './generate-with-agent'

/** A provider rejection like the AI SDK `APICallError`, carrying the rejected request body. */
class RejectedProviderRequest extends Error {
  readonly requestBodyValues: unknown

  constructor(message: string, requestBodyValues?: unknown) {
    super(message)
    this.name = 'RejectedProviderRequest'
    this.requestBodyValues = requestBodyValues
  }
}

function aRequest(overrides?: Partial<AgentGenerationRequest>): AgentGenerationRequest {
  return {
    agentId: 'implementer',
    model: 'zai/glm-5.3-flash',
    thinking: 'high',
    instructions: 'carry the issue',
    prompt: 'please implement issue 564',
    workspacePath: null,
    threadId: null,
    useTools: false,
    workspaceAccess: 'read',
    responseSchema: null,
    maxSteps: 5,
    timeBudgetMs: 1_000,
    stepLimitMs: 1_000,
    ...overrides,
  }
}

type GenerateCall = { readonly prompt: string; readonly options: AgentGenerationOptions }

function agentWithResponseQueue(responses: readonly (AgentGenerationResult | Error)[]): {
  readonly agent: GeneratingAgent
  readonly calls: GenerateCall[]
} {
  const calls: GenerateCall[] = []
  const queue = [...responses]
  const agent: GeneratingAgent = {
    generate: async (prompt: string, options: AgentGenerationOptions) => {
      calls.push({ prompt, options })
      const next = queue.shift()
      if (next instanceof Error) throw next
      if (next === undefined) throw new ProviderCrashed('The test ran out of queued responses.')
      return next
    },
  }
  return { agent, calls }
}

class ProviderCrashed extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProviderCrashed'
  }
}

const ANSWER_SCHEMA = z.object({ answer: z.string() })

function answerWith(text: string): AgentGenerationResult {
  return { text, finishReason: 'stop' }
}

function emptyAnswer(): AgentGenerationResult {
  return { text: '', finishReason: 'stop' }
}

function usefulAnswer(): AgentGenerationResult {
  return { text: 'all done', finishReason: 'stop', suspendPayload: null }
}

function recordedFailure(directory: string, agentId: string): Record<string, unknown> {
  const text = readFileSync(`${directory}/.factory/logs/${agentId}-failed-request.json`, 'utf8')
  return z.record(z.string(), z.unknown()).parse(JSON.parse(text))
}

const agentThatStopsAtTheAbort: GeneratingAgent = {
  generate: async (_prompt, options) =>
    await new Promise((_resolve, reject) => {
      options.abortSignal.addEventListener('abort', () =>
        reject(new ProviderCrashed('The provider answered after the abort.')),
      )
    }),
}

const agentThatNeverSettles: GeneratingAgent = {
  generate: () => new Promise<AgentGenerationResult>(() => undefined),
}

describe('createAgentGeneration', () => {
  it('returns the answer of the agent', async () => {
    const { agent } = agentWithResponseQueue([usefulAnswer()])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    expect(await generate(aRequest())).toStrictEqual({
      object: undefined,
      text: 'all done',
      finishReason: 'stop',
      suspendPayload: null,
    })
  })

  it('passes the thinking level only as the reasoning setting of the model', async () => {
    const { agent, calls } = agentWithResponseQueue([usefulAnswer()])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await generate(aRequest({ thinking: 'high' }))

    expect(calls[0]?.options.modelSettings).toStrictEqual({ reasoning: 'high' })
    expect(calls[0]?.options).not.toHaveProperty('providerOptions')
  })

  it('maps the off thinking level to reasoning none', async () => {
    const { agent, calls } = agentWithResponseQueue([usefulAnswer()])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await generate(aRequest({ thinking: 'off' }))

    expect(calls[0]?.options.modelSettings).toStrictEqual({ reasoning: 'none' })
  })

  it('throws an invalid thinking level error when the thinking level is unknown', async () => {
    const { agent } = agentWithResponseQueue([])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await expect(generate(aRequest({ thinking: 'maximum' }))).rejects.toThrow(
      'The thinking level maximum is not off, low, medium or high.',
    )
  })

  it('continues the remembered thread when the request carries a thread id', async () => {
    const { agent, calls } = agentWithResponseQueue([usefulAnswer()])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await generate(aRequest({ threadId: 'issue-564' }))

    expect(calls[0]?.options.memory).toStrictEqual({ thread: 'issue-564', resource: 'factory' })
    expect(calls[0]?.options.autoResumeSuspendedTools).toBe(true)
  })

  it('tells the agent the shape of its answer without letting a second model rewrite it', async () => {
    const { agent, calls } = agentWithResponseQueue([answerWith('{"answer":"yes"}')])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await generate(aRequest({ responseSchema: ANSWER_SCHEMA }))

    expect(calls[0]?.options.structuredOutput).toStrictEqual({
      schema: ANSWER_SCHEMA,
      jsonPromptInjection: 'system',
      errorStrategy: 'warn',
    })
  })

  it('returns the data that the agent wrote', async () => {
    const { agent } = agentWithResponseQueue([answerWith('{"answer":"yes"}')])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    const response = await generate(aRequest({ responseSchema: ANSWER_SCHEMA }))

    expect(response.object).toStrictEqual({ answer: 'yes' })
  })

  it('asks the agent to correct an answer that does not fit and returns the corrected one', async () => {
    const { agent, calls } = agentWithResponseQueue([
      answerWith('{"reply":"yes"}'),
      answerWith('{"answer":"yes"}'),
    ])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    const response = await generate(
      aRequest({ responseSchema: ANSWER_SCHEMA, threadId: 'issue-564' }),
    )

    expect(response.object).toStrictEqual({ answer: 'yes' })
    expect(calls[1]?.prompt).toBe(
      [
        'The workflow cannot read your last answer:',
        'answer: Required',
        '',
        'Send the whole answer again as one JSON object that matches the schema, and nothing else.',
        'Keep every detail of it. Do not shorten it and do not repeat the work.',
      ].join('\n'),
    )
  })

  it('returns no data when the third answer does not fit either', async () => {
    const { agent, calls } = agentWithResponseQueue([
      answerWith('first'),
      answerWith('second'),
      answerWith('third'),
    ])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    const response = await generate(
      aRequest({ responseSchema: ANSWER_SCHEMA, threadId: 'issue-564' }),
    )

    expect(response).toMatchObject({ object: undefined, text: 'third' })
    expect(calls).toHaveLength(3)
  })

  it('does not ask for a correction when the agent has no memory of its answer', async () => {
    const { agent, calls } = agentWithResponseQueue([answerWith('no data')])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await generate(aRequest({ responseSchema: ANSWER_SCHEMA, threadId: null }))

    expect(calls).toHaveLength(1)
  })

  it('does not ask for a correction when the agent waits for a person', async () => {
    const { agent, calls } = agentWithResponseQueue([
      { text: '', finishReason: 'suspended', suspendPayload: { question: 'Which one?' } },
    ])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    const response = await generate(
      aRequest({ responseSchema: ANSWER_SCHEMA, threadId: 'issue-564' }),
    )

    expect(response.suspendPayload).toStrictEqual({ question: 'Which one?' })
    expect(calls).toHaveLength(1)
  })

  it('retries when the first answer is empty and returns the next answer', async () => {
    const { agent, calls } = agentWithResponseQueue([emptyAnswer(), usefulAnswer()])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    const response = await generate(aRequest())

    expect(response.text).toBe('all done')
    expect(calls).toHaveLength(2)
  })

  it('gives up after three attempts when every answer is empty', async () => {
    const { agent, calls } = agentWithResponseQueue([emptyAnswer(), emptyAnswer(), emptyAnswer()])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    const response = await generate(aRequest())

    expect(response).toStrictEqual({
      object: undefined,
      text: '',
      finishReason: 'stop',
      suspendPayload: undefined,
    })
    expect(calls).toHaveLength(3)
  })

  it('resolves an aborted generation when the generation never settles', async () => {
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agentThatNeverSettles,
    })

    const response = await generate(aRequest({ timeBudgetMs: 100 }))

    expect(response).toStrictEqual({
      object: undefined,
      text: '',
      finishReason: 'aborted',
      suspendPayload: null,
    })
  })

  it('returns an aborted generation when the time budget ran out', async () => {
    const generate = createAgentGeneration({
      workingDirectory: mkdtempSync(join(tmpdir(), 'factory-abort-')),
      agentFor: () => agentThatStopsAtTheAbort,
    })

    expect(await generate(aRequest({ timeBudgetMs: 1 }))).toStrictEqual({
      object: undefined,
      text: '',
      finishReason: 'aborted',
      suspendPayload: null,
    })
  })

  it.each([
    { how: 'ends after the abort', agent: agentThatStopsAtTheAbort },
    { how: 'never settles', agent: agentThatNeverSettles },
  ])('stops an agent that is stuck in a step when its generation $how', async ({ agent }) => {
    const generate = createAgentGeneration({
      workingDirectory: mkdtempSync(join(tmpdir(), 'factory-stuck-')),
      agentFor: () => agent,
    })

    expect(await generate(aRequest({ stepLimitMs: 20 }))).toStrictEqual({
      object: undefined,
      text: '',
      finishReason: 'stuck',
      suspendPayload: null,
    })
  })

  it('lets an agent work for longer than the limit of a step while it finishes steps', async () => {
    const agent: GeneratingAgent = {
      generate: async (_prompt, options) => {
        for (const stepDurationMs of [60, 60, 60, 60]) {
          await pause(stepDurationMs)
          options.onStepFinish()
        }
        return usefulAnswer()
      },
    }
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    expect(await generate(aRequest({ stepLimitMs: 150 }))).toMatchObject({ text: 'all done' })
  })

  it('writes no failure file when the time budget ran out', async () => {
    const workingDirectory = mkdtempSync(join(tmpdir(), 'factory-abort-'))
    const generate = createAgentGeneration({
      workingDirectory,
      agentFor: () => agentThatStopsAtTheAbort,
    })

    await generate(aRequest({ timeBudgetMs: 1 }))

    expect(existsSync(`${workingDirectory}/.factory/logs/implementer-failed-request.json`)).toBe(
      false,
    )
  })

  it('throws the error of the provider unchanged', async () => {
    const rejection = new RejectedProviderRequest('The messages parameter is illegal')
    const { agent } = agentWithResponseQueue([rejection])
    const generate = createAgentGeneration({
      workingDirectory: mkdtempSync(join(tmpdir(), 'factory-capture-')),
      agentFor: () => agent,
    })

    await expect(generate(aRequest())).rejects.toBe(rejection)
  })

  it('writes the agent and the model of a rejected request to the failure file', async () => {
    const workingDirectory = mkdtempSync(join(tmpdir(), 'factory-capture-'))
    const { agent } = agentWithResponseQueue([
      new RejectedProviderRequest('The messages parameter is illegal'),
    ])
    const generate = createAgentGeneration({ workingDirectory, agentFor: () => agent })

    await expect(generate(aRequest())).rejects.toThrow('The messages parameter is illegal')

    expect(recordedFailure(workingDirectory, 'implementer')).toMatchObject({
      agentId: 'implementer',
      model: 'zai/glm-5.3-flash',
    })
  })

  it('records the timestamp, thinking level and rejected request body in the failure file', async () => {
    const workingDirectory = mkdtempSync(join(tmpdir(), 'factory-capture-'))
    process.chdir(workingDirectory)
    const { agent } = agentWithResponseQueue([
      new RejectedProviderRequest('illegal messages', {
        messages: [{ role: 'user', content: 'please implement' }],
      }),
    ])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await expect(generate(aRequest())).rejects.toThrow('illegal messages')

    const recorded = recordedFailure(workingDirectory, 'implementer')
    expect(typeof recorded['timestamp']).toBe('string')
    expect(recorded).toStrictEqual({
      timestamp: recorded['timestamp'],
      agentId: 'implementer',
      model: 'zai/glm-5.3-flash',
      thinking: 'high',
      requestBody: {
        messages: [{ role: 'user', content: 'please implement' }],
      },
    })
  })

  it('overwrites the failure file so each agent keeps only its newest failure', async () => {
    const workingDirectory = mkdtempSync(join(tmpdir(), 'factory-overwrite-'))
    process.chdir(workingDirectory)
    const { agent } = agentWithResponseQueue([
      new RejectedProviderRequest('first failure', { attempt: 1 }),
      new RejectedProviderRequest('second failure', { attempt: 2 }),
    ])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await expect(generate(aRequest())).rejects.toThrow('first failure')
    await expect(generate(aRequest())).rejects.toThrow('second failure')

    expect(recordedFailure(workingDirectory, 'implementer')['requestBody']).toStrictEqual({
      attempt: 2,
    })
    expect(readdirSync(`${workingDirectory}/.factory/logs`)).toStrictEqual([
      'implementer-failed-request.json',
    ])
  })

  it('notes the missing request body when the error carries none', async () => {
    const workingDirectory = mkdtempSync(join(tmpdir(), 'factory-nobody-'))
    process.chdir(workingDirectory)
    const { agent } = agentWithResponseQueue([new ProviderCrashed('refused without a body')])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await expect(generate(aRequest())).rejects.toThrow('refused without a body')

    const recorded = recordedFailure(workingDirectory, 'implementer')
    expect(recorded['requestBody']).toBeNull()
    expect(recorded['note']).toBe('The request body was not available on the error.')
  })

  it('rethrows the original error when the failure capture itself fails', async () => {
    const workingDirectory = mkdtempSync(join(tmpdir(), 'factory-capture-broken-'))
    process.chdir(workingDirectory)
    // A regular file where the log directory belongs makes mkdirSync fail for every user.
    writeFileSync(`${workingDirectory}/.factory`, 'not a directory')
    const rejection = new RejectedProviderRequest('the real generation failure')
    const { agent } = agentWithResponseQueue([rejection])
    const generate = createAgentGeneration({
      workingDirectory: process.cwd(),
      agentFor: () => agent,
    })

    await expect(generate(aRequest())).rejects.toBe(rejection)
  })
})

describe('failedProviderRequestOf', () => {
  const request = aRequest()

  it('carries the rejected request body when the error has one', () => {
    const record = failedProviderRequestOf(
      request,
      new RejectedProviderRequest('illegal', { prompt: 'hello' }),
      '2026-10-23T10:00:00.000Z',
    )

    expect(record).toStrictEqual({
      timestamp: '2026-10-23T10:00:00.000Z',
      agentId: 'implementer',
      model: 'zai/glm-5.3-flash',
      thinking: 'high',
      requestBody: { prompt: 'hello' },
    })
  })

  it('carries a null request body and a note when the error has none', () => {
    const record = failedProviderRequestOf(
      request,
      new ProviderCrashed('boom'),
      '2026-10-23T10:00:00.000Z',
    )

    expect(record.requestBody).toBeNull()
    expect(record.note).toBe('The request body was not available on the error.')
  })

  it('carries a null request body when the error carries the body as undefined', () => {
    const record = failedProviderRequestOf(
      request,
      new RejectedProviderRequest('illegal messages'),
      '2026-10-23T10:00:00.000Z',
    )

    expect(record['requestBody']).toBeNull()
    expect(record['note']).toBe('The request body was not available on the error.')
  })

  it('carries a null request body when the failure was not an error object', () => {
    const record = failedProviderRequestOf(
      request,
      'the provider gave up',
      '2026-10-23T10:00:00.000Z',
    )

    expect(record.requestBody).toBeNull()
    expect(record.note).toBe('The request body was not available on the error.')
  })
})

const originalWorkingDirectory = process.cwd()

beforeEach(() => {
  process.chdir(originalWorkingDirectory)
})

afterEach(() => {
  process.chdir(originalWorkingDirectory)
})
