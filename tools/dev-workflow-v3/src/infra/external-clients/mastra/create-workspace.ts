import { LocalFilesystem, LocalSandbox, Workspace, WORKSPACE_TOOLS } from '@mastra/core/workspace'
import { z } from 'zod'

const { FILESYSTEM, SANDBOX } = WORKSPACE_TOOLS

/** Every tool that changes a file or a folder. */
const CHANGING_TOOLS: readonly string[] = [
  FILESYSTEM.WRITE_FILE,
  FILESYSTEM.EDIT_FILE,
  FILESYSTEM.AST_EDIT,
  FILESYSTEM.DELETE,
  FILESYSTEM.MKDIR,
]

const commandInputSchema = z.object({ command: z.string() })

const pathInputSchema = z.object({ path: z.string() })

/** @riviere-role external-client-model */
export type WorkspaceAction =
  | { readonly kind: 'command'; readonly command: string }
  | { readonly kind: 'file-change'; readonly path: string | null }

/**
 * Says why an agent may not do something, or null when it may.
 *
 * @riviere-role external-client-model
 */
export type RefusalOf = (action: WorkspaceAction) => string | null

/**
 * @riviere-role external-client-service
 */
export function createWorkspace(
  worktreePath: string,
  options: { readonly readOnly: boolean; readonly refusalOf: RefusalOf },
): Workspace {
  return new Workspace({
    filesystem: new LocalFilesystem({ basePath: worktreePath, readOnly: options.readOnly }),
    sandbox: new LocalSandbox({ workingDirectory: worktreePath }),
    tools: {
      [FILESYSTEM.READ_FILE]: { maxOutputTokens: 16_000 },
      hooks: {
        beforeToolCall: (context) => guardWorkspace(context, options.refusalOf),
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
  context: { readonly toolName: string; readonly input: unknown },
  refusalOf: RefusalOf,
): { readonly proceed: false; readonly output: string } | undefined {
  const action = actionOf(context)
  const refusal = action === null ? null : refusalOf(action)
  return refusal === null ? undefined : { proceed: false, output: refusal }
}

function actionOf(context: {
  readonly toolName: string
  readonly input: unknown
}): WorkspaceAction | null {
  if (context.toolName === SANDBOX.EXECUTE_COMMAND) {
    const input = commandInputSchema.safeParse(context.input)
    return input.success ? { kind: 'command', command: input.data.command } : null
  }
  if (!CHANGING_TOOLS.includes(context.toolName)) return null
  const input = pathInputSchema.safeParse(context.input)
  return { kind: 'file-change', path: input.success ? input.data.path : null }
}
