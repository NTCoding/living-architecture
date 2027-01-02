import { z } from 'zod'
import { AgentCommand } from './agent-command'
import { WorkspacePath } from './workspace-path'

const PROTECTED_FILES: readonly string[] = ['nx.json', 'tsconfig.base.json', 'eslint.config.mjs']

const PROTECTED_FILE_STARTS = ['vitest.config.', 'vite.config.'] as const

const AGENT_ACTION_SCHEMA = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('command'),
    command: z.string(),
    workspacePath: z.string(),
    directory: z.string().nullable(),
    readOnly: z.boolean(),
  }),
  z.object({ kind: z.literal('file-change'), path: z.string().nullable() }),
  z.object({ kind: z.literal('file-read'), path: z.string() }),
])

type AttemptedAction = z.infer<typeof AGENT_ACTION_SCHEMA>

/**
 * Something an agent wants to do in its workspace, with the rules for what it may not do.
 *
 * @riviere-role value-object
 */
export class AgentAction {
  declare private readonly brand: 'AgentAction'

  private constructor(private readonly attempted: AttemptedAction) {}

  static parse(value: unknown): AgentAction {
    return new AgentAction(AGENT_ACTION_SCHEMA.parse(value))
  }

  /** Why the agent may not do this, or null when it may. */
  refusal(): string | null {
    switch (this.attempted.kind) {
      case 'command':
        return refusalOfCommand(AgentCommand.parse(this.attempted))
      case 'file-change':
        return refusalOfFileChange(this.attempted.path)
      case 'file-read':
        return refusalOfFileRead(this.attempted.path)
    }
  }
}

function refusalOfCommand(command: AgentCommand): string | null {
  return (
    command.refusal() ??
    command
      .outputs()
      .map(refusalOfFileChange)
      .find((refusal) => refusal !== null) ??
    null
  )
}

function refusalOfFileChange(path: string | null): string | null {
  if (path === null) return "Refused: the workflow can't tell which file this changes."
  const name = path.slice(path.lastIndexOf('/') + 1)
  const isProtected =
    PROTECTED_FILES.includes(name) || PROTECTED_FILE_STARTS.some((start) => name.startsWith(start))
  if (!isProtected) return refusalOfFileRead(path)
  return `Refused: ${name} is a protected configuration file. Ask the person with the ask-user tool when it has to change.`
}

function refusalOfFileRead(path: string): string | null {
  return WorkspacePath.from('/').join(path).isSecret()
    ? 'Refused: a .env file may contain secrets.'
    : null
}
