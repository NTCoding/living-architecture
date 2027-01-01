import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import type { z } from 'zod'
import type { RequestContext } from '@mastra/core/request-context'
import type { OpenAICompatibleConfig } from '@mastra/core/llm'
import type { AgentRequest } from './create-agent'
import type { WorkspaceAccess } from './create-workspace'
import { agentRequestContextOf, serializableGenerationModelOf } from './create-agent'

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
}

/** @riviere-role external-client-model */
export interface AgentGenerationOptions {
  readonly maxSteps: number
  readonly modelSettings: { readonly reasoning: 'none' | 'low' | 'medium' | 'high' }
  readonly abortSignal: AbortSignal
  readonly requestContext: RequestContext
  readonly memory?: { readonly thread: string; readonly resource: string }
  readonly autoResumeSuspendedTools?: boolean
  readonly structuredOutput?: {
    readonly schema: z.ZodType<unknown>
    readonly model: OpenAICompatibleConfig
  }
}

/** @riviere-role external-client-model */
export interface AgentGenerationResult {
  readonly object?: unknown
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

function isEmptyAnswer(response: AgentGeneration): boolean {
  return (
    response.finishReason === 'stop' && response.text.trim() === '' && response.object === undefined
  )
}

async function generateWithRetry(
  workingDirectory: string,
  agentFor: (request: AgentRequest) => GeneratingAgent,
  request: AgentGenerationRequest,
  attempt: number,
): Promise<AgentGeneration> {
  const response = await withHangWatchdog(
    generateOnce(workingDirectory, agentFor, request),
    request,
  )
  if (!isEmptyAnswer(response) || attempt >= 2) return response
  return generateWithRetry(workingDirectory, agentFor, request, attempt + 1)
}

/**
 * Resolves an aborted answer when the generation promise never settles. Mastra evicts
 * run-scoped workflows after an idle TTL, and the eviction leaves the pending await
 * unsettled, which hung the whole run. The grace period lets the generation's own abort
 * budget fire first; the watchdog only steps in when that has silently failed.
 *
 * @riviere-role external-client-service
 */
export function withHangWatchdog(
  generation: Promise<AgentGeneration>,
  request: AgentGenerationRequest,
): Promise<AgentGeneration> {
  const watchdog = new Resolvable<AgentGeneration>()
  const timer = setTimeout(
    () =>
      watchdog.settle({
        object: undefined,
        text: '',
        finishReason: 'aborted',
        suspendPayload: null,
      }),
    request.timeBudgetMs + abortGraceMs(request),
  )
  return Promise.race([generation, watchdog.promise]).finally(() => clearTimeout(timer))
}

/** A promise whose value can be supplied later, by the watchdog timer. */
class Resolvable<T> {
  readonly promise: Promise<T>
  // Assigned exactly once by the promise executor inside the constructor.
  private resolve!: (value: T) => void

  constructor() {
    this.promise = new Promise<T>((settled) => {
      this.resolve = settled
    })
  }

  settle(value: T): void {
    this.resolve(value)
  }
}

function abortGraceMs(request: AgentGenerationRequest): number {
  return Math.min(60_000, request.timeBudgetMs)
}

async function generateOnce(
  workingDirectory: string,
  agentFor: (request: AgentRequest) => GeneratingAgent,
  request: AgentGenerationRequest,
): Promise<AgentGeneration> {
  const agent = agentFor(agentRequestOf(request))
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), request.timeBudgetMs)
  try {
    const options = { ...conversationOptions(request), abortSignal: abort.signal }
    const response =
      request.responseSchema === null
        ? await agent.generate(request.prompt, options)
        : await agent.generate(request.prompt, {
            ...options,
            structuredOutput: {
              schema: request.responseSchema,
              model: serializableGenerationModelOf(options.requestContext),
            },
          })
    return {
      object: ownAnswerOf(request.responseSchema, response.text) ?? response.object,
      text: response.text,
      finishReason: String(response.finishReason),
      suspendPayload: response.suspendPayload,
    }
  } catch (error) {
    if (!abort.signal.aborted) {
      try {
        captureFailedRequest(workingDirectory, request, error)
      } catch {
        // The capture is best-effort: the original generation error matters more than the record.
      }
      throw error
    }
    return { object: undefined, text: '', finishReason: 'aborted', suspendPayload: null }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The data that the agent wrote itself. Mastra lets a second model turn the text into data, and
 * that model shortens a long answer, so its version only counts when the text isn't the data yet.
 */
function ownAnswerOf(schema: z.ZodType<unknown> | null, text: string): unknown {
  const written = jsonObjectIn(text)
  return schema?.safeParse(written).success === true ? written : undefined
}

function jsonObjectIn(text: string): unknown {
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    return undefined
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
