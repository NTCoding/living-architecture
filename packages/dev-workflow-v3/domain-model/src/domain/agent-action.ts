import { z } from 'zod'

const FORBIDDEN_FLAGS = ['--no-verify', '--force', '--hard'] as const

/** The workflow does these itself, so an agent never needs them. */
const FORBIDDEN_COMMANDS = ['git push', 'gh pr', 'gh api'] as const

const PROTECTED_FILES: readonly string[] = ['nx.json', 'tsconfig.base.json', 'eslint.config.mjs']

const PROTECTED_FILE_STARTS = ['vitest.config.', 'vite.config.'] as const

const VERIFICATION_TARGETS = [
  'lint',
  'role-check',
  'verify',
  'test',
  'role-enforcement-bin',
] as const

const AGENT_ACTION_SCHEMA = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('command'), command: z.string() }),
  z.object({ kind: z.literal('file-change'), path: z.string().nullable() }),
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
        return refusalOfCommand(this.attempted.command)
      case 'file-change':
        return refusalOfFileChange(this.attempted.path)
    }
  }
}

function refusalOfCommand(command: string): string | null {
  const flag = FORBIDDEN_FLAGS.find((candidate) => command.includes(candidate))
  if (flag !== undefined) return `Refused: the flag ${flag} is forbidden.`
  if (FORBIDDEN_COMMANDS.some((forbidden) => runs(command, forbidden))) {
    return 'Refused: the workflow pushes the branch and opens the pull request, not you.'
  }
  if (isVerification(command) && command.includes('|')) {
    return 'Refused: never run checks through `tail` or `grep`, you will not see the exact failure reason and will waste time reading files. Run the command bare.'
  }
  return null
}

function refusalOfFileChange(path: string | null): string | null {
  if (path === null) return "Refused: the workflow can't tell which file this changes."
  const name = path.slice(path.lastIndexOf('/') + 1)
  const isProtected =
    PROTECTED_FILES.includes(name) || PROTECTED_FILE_STARTS.some((start) => name.startsWith(start))
  if (!isProtected) return null
  return `Refused: ${name} is a protected configuration file. Ask the person with the ask-user tool when it has to change.`
}

/** Finds the command wherever a shell would start one, with any whitespace between its words. */
function runs(command: string, forbidden: string): boolean {
  const words = command
    .split(/\s|&&|\|\||[;&|()`]/)
    .filter((word) => word !== '')
    .join(' ')
  return new RegExp(`(?:^| )${forbidden}(?: |-|$)`).test(words)
}

/**
 * The output of a check must come back whole. A pipe through `tail` or `grep` hides the failure
 * and the exit code.
 */
function isVerification(command: string): boolean {
  const invoked = /(?:nx|pnpm|npm|yarn)\s+([^|]*)/.exec(command)?.[1]
  if (invoked === undefined) return false
  return VERIFICATION_TARGETS.some((target) => invoked.toLowerCase().includes(target))
}
