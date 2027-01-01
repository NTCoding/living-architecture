import { LocalFilesystem, Workspace, WORKSPACE_TOOLS } from '@mastra/core/workspace'
import type { WorkspaceSandbox } from '@mastra/core/workspace'
import { z } from 'zod'
import type { SandboxRequest } from './create-sandbox'

const { FILESYSTEM, SANDBOX } = WORKSPACE_TOOLS

/** Every tool that changes a file or a folder. */
const CHANGING_TOOLS: readonly string[] = [
  FILESYSTEM.WRITE_FILE,
  FILESYSTEM.EDIT_FILE,
  FILESYSTEM.AST_EDIT,
  FILESYSTEM.DELETE,
  FILESYSTEM.MKDIR,
]

const commandInputSchema = z.object({ command: z.string(), cwd: z.string().nullish() })

const pathInputSchema = z.object({ path: z.string() })

/** @riviere-role external-client-model */
export type WorkspaceAccess = 'write' | 'read' | 'read-without-shell'

/** @riviere-role external-client-model */
export type WorkspaceAction =
  | ({
      readonly kind: 'command'
      readonly command: string
      /** The folder that the agent asked for, or null for the workspace itself. */
      readonly directory: string | null
    } & SandboxRequest)
  | { readonly kind: 'file-change'; readonly path: string | null }
  | { readonly kind: 'file-read'; readonly path: string }

/**
 * Says why an agent may not do something, or null when it may.
 *
 * @riviere-role external-client-model
 */
export type RefusalOf = (action: WorkspaceAction) => string | null

/** @riviere-role external-client-model */
export interface WorkspaceRules {
  readonly refusalOf: RefusalOf
  readonly createSandbox: (request: SandboxRequest) => WorkspaceSandbox
}

/**
 * The folder that an agent works in. An agent that reads the work of an outsider doesn't get a
 * shell, so it can't run anything and can't send anything.
 *
 * @riviere-role external-client-service
 */
export function createWorkspace(
  workspacePath: string,
  access: WorkspaceAccess,
  rules: WorkspaceRules,
): Workspace {
  const request = { workspacePath, readOnly: access !== 'write' }
  return new Workspace({
    filesystem: new LocalFilesystem({ basePath: workspacePath, readOnly: request.readOnly }),
    ...(access === 'read-without-shell' ? {} : { sandbox: rules.createSandbox(request) }),
    tools: {
      [FILESYSTEM.READ_FILE]: { maxOutputTokens: 16_000 },
      hooks: {
        beforeToolCall: (context) => guardWorkspace(context, request, rules.refusalOf),
      },
    },
  })
}

/**
 * Stops a tool call before it happens when the action behind it is refused.
 *
 * @riviere-role external-client-service
 */
export function guardWorkspace(
  call: { readonly toolName: string; readonly input: unknown },
  request: SandboxRequest,
  refusalOf: RefusalOf,
): { readonly proceed: false; readonly output: string } | undefined {
  const action = actionOf(call, request)
  const refusal = action === null ? null : refusalOf(action)
  return refusal === null ? undefined : { proceed: false, output: refusal }
}

function actionOf(
  call: { readonly toolName: string; readonly input: unknown },
  request: SandboxRequest,
): WorkspaceAction | null {
  if (call.toolName === SANDBOX.EXECUTE_COMMAND) {
    const input = commandInputSchema.safeParse(call.input)
    if (!input.success) return null
    return {
      kind: 'command',
      command: input.data.command,
      directory: input.data.cwd ?? null,
      ...request,
    }
  }
  const input = pathInputSchema.safeParse(call.input)
  const path = input.success ? input.data.path : null
  if (CHANGING_TOOLS.includes(call.toolName)) return { kind: 'file-change', path }
  return path === null ? null : { kind: 'file-read', path }
}
