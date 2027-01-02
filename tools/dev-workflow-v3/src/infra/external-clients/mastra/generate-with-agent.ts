import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import type { z } from 'zod'
import type { RequestContext } from '@mastra/core/request-context'
import type { AgentRequest } from './create-agent'
import type { WorkspaceAccess } from './create-workspace'
import { readAgentAnswer } from './agent-answer'
import { agentRequestContextOf } from './create-agent'

const LONGEST_GRACE_MS = 60_000

/** @riviere-role external-client-model */
export interface AgentGenerationRequest {
  readonly agentId: string
  readonly model: string
  readonly thinking: string
  readonly instructions: string
  readonly prompt: string
  readonly workspacePath: string | null
  readonly threadId: string | null
  readonly useTools: boolean
  readonly workspaceAccess: WorkspaceAccess
  readonly responseSchema: z.ZodType<unknown> | null
  readonly maxSteps: number
  readonly timeBudgetMs: number
  /** An agent that works longer than this on one step is stuck. */
  readonly stepLimitMs: number
}

/** @riviere-role external-client-model */
export interface AgentGenerationOptions {
  readonly maxSteps: number
  readonly modelSettings: { readonly reasoning: 'none' | 'low' | 'medium' | 'high' }
  readonly abortSignal: AbortSignal
  readonly onStepFinish: () => void
  readonly requestContext: RequestContext
  readonly memory?: { readonly thread: string; readonly resource: string }
  readonly autoResumeSuspendedTools?: boolean
  readonly structuredOutput?: {
    readonly schema: z.ZodType<unknown>
    readonly jsonPromptInjection: 'system'
    readonly errorStrategy: 'warn'
  }
}

/** @riviere-role external-client-model */
export interface AgentGenerationResult {
  readonly text: string
  readonly finishReason: unknown
  readonly suspendPayload?: unknown
}

/** @riviere-role external-client-model */
export interface GeneratingAgent {
  readonly generate: (
    prompt: string,
    options: AgentGenerationOptions,
  ) => Promise<AgentGenerationResult>
}

/** @riviere-role external-client-model */
export interface AgentGeneration {
  readonly object: unknown
  readonly text: string
  readonly finishReason: string
  readonly suspendPayload: unknown
}

/** @riviere-role external-client-model */
export interface FailedProviderRequest {
  readonly timestamp: string
  readonly agentId: string
  readonly model: string
  readonly thinking: string
  readonly requestBody: unknown
  readonly note?: string
}

function conversationOptions(request: AgentGenerationRequest) {
  return {
    maxSteps: request.maxSteps,
    modelSettings: { reasoning: reasoningLevelOf(request.thinking) },
    requestContext: agentContextOf(request),
    ...(request.threadId === null
      ? {}
      : {
          memory: { thread: request.threadId, resource: 'factory' },
          autoResumeSuspendedTools: true,
        }),
  }
}

/**
 * @riviere-role external-client-service
 */
export function createAgentGeneration(dependencies: {
  readonly workingDirectory: string
  readonly agentFor: (request: AgentRequest) => GeneratingAgent
}): (request: AgentGenerationRequest) => Promise<AgentGeneration> {
  return async (request) =>
    generateWithRetry(dependencies.workingDirectory, dependencies.agentFor, request, 0)
}

/**
 * What to ask next when nobody can use the answer, or null when there is nothing to ask. Only an
 * agent that remembers its last answer can correct it.
 */
function nextRequestAfter(
  request: AgentGenerationRequest,
  response: AgentGeneration,
): AgentGenerationRequest | null {
  if (response.finishReason !== 'stop') return null
  if (response.text.trim() === '') return request
  if (request.responseSchema === null || request.threadId === null) return null
  const answer = readAgentAnswer(request.responseSchema, response.text)
  return answer.kind === 'data' ? null : { ...request, prompt: correctionFor(answer.reason) }
}

function correctionFor(reason: string): string {
  return [
    'The workflow cannot read your last answer:',
    reason,
    '',
    'Send the whole answer again as one JSON object that matches the schema, and nothing else.',
    'Keep every detail of it. Do not shorten it and do not repeat the work.',
  ].join('\n')
}

function dataOf(request: AgentGenerationRequest, text: string): unknown {
  if (request.responseSchema === null) return undefined
  const answer = readAgentAnswer(request.responseSchema, text)
  return answer.kind === 'data' ? answer.data : undefined
}

async function generateWithRetry(
  workingDirectory: string,
  agentFor: (request: AgentRequest) => GeneratingAgent,
  request: AgentGenerationRequest,
  attempt: number,
): Promise<AgentGeneration> {
  const response = await generateOnce(workingDirectory, agentFor, request)
  const next = attempt >= 2 ? null : nextRequestAfter(request, response)
  if (next === null) return response
  return generateWithRetry(workingDirectory, agentFor, next, attempt + 1)
}

/**
 * Gives up on a generation that never settles after it was told to stop. Mastra evicts run-scoped
 * workflows after an idle TTL, and the eviction leaves the pending await unsettled, which hung the
 * whole run. The grace period lets the generation end by itself first.
 */
async function withHangWatchdog(
  generation: Promise<AgentGeneration>,
  stop: AbortSignal,
  graceMs: number,
): Promise<AgentGeneration> {
  const finished = new AbortController()
  try {
    return await Promise.race([generation, stoppedAfterGrace(stop, graceMs, finished.signal)])
  } finally {
    finished.abort()
  }
}

async function stoppedAfterGrace(
  stop: AbortSignal,
  graceMs: number,
  finished: AbortSignal,
): Promise<AgentGeneration> {
  await once(stop, 'abort', { signal: finished })
  await pause(graceMs, undefined, { signal: finished })
  return stoppedBy(stop)
}

/** The reason of the signal says which limit stopped the agent. */
function stoppedBy(stop: AbortSignal): AgentGeneration {
  return { object: undefined, text: '', finishReason: String(stop.reason), suspendPayload: null }
}

function graceMsOf(request: AgentGenerationRequest): number {
  return Math.min(LONGEST_GRACE_MS, request.timeBudgetMs, request.stepLimitMs)
}

async function generateOnce(
  workingDirectory: string,
  agentFor: (request: AgentRequest) => GeneratingAgent,
  request: AgentGenerationRequest,
): Promise<AgentGeneration> {
  const agent = agentFor(agentRequestOf(request))
  const stop = new AbortController()
  const budget = setTimeout(() => stop.abort('aborted'), request.timeBudgetMs)
  const step = setTimeout(() => stop.abort('stuck'), request.stepLimitMs)
  try {
    const generation = answerOf(agent, request, {
      abortSignal: stop.signal,
      onStepFinish: () => {
        step.refresh()
      },
    })
    return await withHangWatchdog(generation, stop.signal, graceMsOf(request))
  } catch (error) {
    if (stop.signal.aborted) return stoppedBy(stop.signal)
    try {
      captureFailedRequest(workingDirectory, request, error)
    } catch {
      // The capture is best-effort: the original generation error matters more than the record.
    }
    throw error
  } finally {
    clearTimeout(budget)
    clearTimeout(step)
  }
}

async function answerOf(
  agent: GeneratingAgent,
  request: AgentGenerationRequest,
  limits: Pick<AgentGenerationOptions, 'abortSignal' | 'onStepFinish'>,
): Promise<AgentGeneration> {
  const response = await agent.generate(request.prompt, {
    ...conversationOptions(request),
    ...limits,
    ...(request.responseSchema === null
      ? {}
      : {
          structuredOutput: {
            schema: request.responseSchema,
            jsonPromptInjection: 'system',
            errorStrategy: 'warn',
          },
        }),
  })
  return {
    object: dataOf(request, response.text),
    text: response.text,
    finishReason: String(response.finishReason),
    suspendPayload: response.suspendPayload,
  }
}

function reasoningLevelOf(level: string): 'none' | 'low' | 'medium' | 'high' {
  if (level === 'off') return 'none'
  if (level === 'low' || level === 'medium' || level === 'high') return level
  throw new InvalidThinkingLevel(level)
}

function agentRequestOf(request: AgentGenerationRequest): AgentRequest {
  return {
    id: request.agentId,
    model: request.model,
    instructions: request.instructions,
    workspacePath: request.workspacePath,
    threadId: request.threadId,
    useTools: request.useTools,
    workspaceAccess: request.workspaceAccess,
  }
}

function agentContextOf(request: AgentGenerationRequest): RequestContext {
  return agentRequestContextOf(agentRequestOf(request))
}

/**
 * Builds the record persisted when a model provider rejects a request. The AI SDK carries the
 * complete rejected request body on `requestBodyValues` of an `APICallError`; without this record
 * the evidence is lost, because nothing is persisted before a failed generation ends.
 *
 * @riviere-role external-client-service
 */
export function failedProviderRequestOf(
  request: AgentGenerationRequest,
  error: unknown,
  timestamp: string,
): FailedProviderRequest {
  const body = requestBodyValuesOf(error)
  return {
    timestamp,
    agentId: request.agentId,
    model: request.model,
    thinking: request.thinking,
    requestBody: body,
    ...(body === null ? { note: 'The request body was not available on the error.' } : {}),
  }
}

function requestBodyValuesOf(error: unknown): unknown {
  if (typeof error === 'object' && error !== null && 'requestBodyValues' in error) {
    const body: unknown = error['requestBodyValues']
    return body === undefined ? null : body
  }
  return null
}

function captureFailedRequest(
  workingDirectory: string,
  request: AgentGenerationRequest,
  error: unknown,
): void {
  const directory = `${workingDirectory}/.factory/logs`
  const record = failedProviderRequestOf(request, error, new Date().toISOString())
  mkdirSync(directory, { recursive: true })
  const destination = join(directory, `${request.agentId}-failed-request.json`)
  const temporary = join(directory, `${request.agentId}-failed-request-${randomUUID()}.tmp`)
  writeFileSync(temporary, JSON.stringify(record, null, 2))
  renameSync(temporary, destination)
}

/** @riviere-role external-client-error */
class InvalidThinkingLevel extends Error {
  constructor(level: string) {
    super(`The thinking level ${level} is not off, low, medium or high.`)
    this.name = 'InvalidThinkingLevel'
  }
}
