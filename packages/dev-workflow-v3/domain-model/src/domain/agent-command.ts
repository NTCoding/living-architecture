import { z } from 'zod'
import { ShellCommand } from './shell-command'
import type { ShellProgram } from './shell-program'
import { WorkspacePath } from './workspace-path'

const AGENT_COMMAND_SCHEMA = z.object({
  command: z.string(),
  workspacePath: z.string(),
  /** The folder that the agent asked to work in, or null for the workspace itself. */
  directory: z.string().nullable(),
  readOnly: z.boolean(),
})

type Asked = z.infer<typeof AGENT_COMMAND_SCHEMA>

type GitCall = {
  readonly subcommand: string
  readonly arguments: readonly string[]
  readonly hasOwnConfiguration: boolean
}

const FORBIDDEN_FLAGS = ['--no-verify', '--force', '--hard'] as const

/** Git accepts the start of a flag instead of the whole flag. */
const SHORTEST_START_OF_A_FLAG = 5

/** The variables that turn the hooks off or that let git work somewhere else. */
const FORBIDDEN_VARIABLES =
  /^(?:HUSKY|GIT_CONFIG\w*|GIT_DIR|GIT_WORK_TREE|GIT_INDEX_FILE|GIT_COMMON_DIR|GIT_EXEC_PATH)=/

const GIT_FLAGS_WITH_A_VALUE: readonly string[] = ['-C', '--namespace']

const GIT_FLAGS_THAT_CONFIGURE = /^(?:-c|--config-env|--git-dir|--work-tree|--exec-path)(?:=|$)/

/** A cluster like -anm. The letters after m, F, C or c are the value of that flag. */
const COMMIT_WITHOUT_HOOKS = /^-[^-mFCc]*n/

/** The flags of `git branch` that list branches. Any other flag changes a branch. */
const BRANCH_FLAGS_THAT_LIST =
  /^(?:-[alrv]+|--(?:all|contains|format|list|merged|no-contains|no-merged|remotes|show-current|sort|verbose)(?:=.*)?)$/

/** With one of these flags, a name after it is what to look for and not a new branch. */
const BRANCH_FLAGS_THAT_TAKE_A_NAME = /^(?:-l|--(?:contains|list|merged|no-contains|no-merged))$/

const STASH_COMMANDS_THAT_READ: readonly string[] = ['list', 'show']

/** Every group of the GitHub CLI, with the commands in it that an agent may use. */
const GITHUB_COMMANDS: Readonly<Record<string, readonly string[]>> = {
  alias: [],
  api: [],
  auth: [],
  cache: [],
  config: [],
  extension: [],
  gist: [],
  issue: ['list', 'status', 'view'],
  label: [],
  pr: [],
  project: [],
  release: [],
  repo: [],
  ruleset: [],
  run: ['list', 'view', 'watch'],
  secret: [],
  variable: [],
  workflow: [],
}

const GIT_COMMANDS_THAT_READ: readonly string[] = [
  'blame',
  'cat-file',
  'describe',
  'diff',
  'diff-tree',
  'grep',
  'log',
  'ls-files',
  'ls-tree',
  'merge-base',
  'rev-list',
  'rev-parse',
  'shortlog',
  'show',
  'show-ref',
  'stash',
  'status',
]

/** The programs that only read, each with the arguments that would make it write. */
const PROGRAMS_THAT_READ: Readonly<Record<string, RegExp | null>> = {
  '': null,
  '[': null,
  basename: null,
  case: null,
  cat: null,
  cd: null,
  comm: null,
  cut: null,
  diff: null,
  dirname: null,
  done: null,
  du: null,
  echo: null,
  egrep: null,
  esac: null,
  fgrep: null,
  fi: null,
  file: null,
  find: /^-(?:delete|exec|execdir|ok|okdir|fls|fprint\w*)$/,
  for: null,
  gh: null,
  git: /^--output(?:=|$)/,
  grep: null,
  head: null,
  jq: null,
  ls: null,
  nl: null,
  printf: null,
  pwd: null,
  realpath: null,
  rg: /^--pre(?:=|$)/,
  sed: /^(?:-[a-zA-Z]*i|--in-place)/,
  sort: /^(?:-[a-zA-Z]*o|--output)/,
  stat: null,
  tail: null,
  test: null,
  tr: null,
  tree: /^-o$/,
  true: null,
  uniq: null,
  wc: null,
  '}': null,
}

const SHELLS: readonly string[] = ['bash', 'eval', 'sh', 'zsh']

const VERIFICATION_TARGETS = ['lint', 'role-check', 'verify', 'test', 'role-enforcement-bin']

/**
 * A shell command that an agent wants to run in its workspace.
 *
 * @riviere-role value-object
 */
export class AgentCommand {
  declare private readonly brand: 'AgentCommand'

  private constructor(
    private readonly asked: Asked,
    private readonly programs: readonly ShellProgram[],
  ) {}

  static parse(value: unknown): AgentCommand {
    const asked = AGENT_COMMAND_SCHEMA.parse(value)
    return new AgentCommand(asked, ShellCommand.parse(asked.command).programs())
  }

  /** Every file that the shell itself writes to. */
  outputs(): readonly string[] {
    return this.programs
      .flatMap((program) => program.outputs())
      .filter((path) => path !== '/dev/null')
  }

  /** Why the agent may not run this, or null when it may. */
  refusal(): string | null {
    return (
      firstOf(this.programs, refusalOfFlags) ??
      firstOf(this.programs, refusalOfGitHub) ??
      firstOf(this.programs.flatMap(gitCallsOf), refusalOfGit) ??
      this.refusalOfPaths() ??
      this.refusalOfWriting() ??
      this.refusalOfHiddenOutput()
    )
  }

  private refusalOfPaths(): string | null {
    const workspace = WorkspacePath.from(this.asked.workspacePath)
    const start = this.asked.directory === null ? workspace : workspace.join(this.asked.directory)
    const used = this.programs.reduce<{ folder: WorkspacePath; paths: readonly WorkspacePath[] }>(
      ({ folder, paths }, program) => {
        const found = [...program.arguments(), ...program.outputs()]
          .map((word) => word.slice(word.indexOf('=') + 1))
          .map((path) => folder.join(path))
        const next = program.name() === 'cd' ? folder.join(program.arguments()[0] ?? '~') : folder
        return { folder: next, paths: [...paths, ...found, next] }
      },
      { folder: start, paths: [start] },
    )
    if (used.paths.some((path) => path.isSecret())) {
      return 'Refused: a .env file may contain secrets.'
    }
    const outside = used.paths.find((path) => path.isOutsideTheWorkspace())
    if (outside === undefined) return null
    return `Refused: ${outside.value()} is outside your worktree. Work in ${this.asked.workspacePath} only.`
  }

  private refusalOfWriting(): string | null {
    if (!this.asked.readOnly) return null
    const [output] = this.outputs()
    if (output !== undefined) return `Refused: you may only read, so don't write to ${output}.`
    return firstOf(this.programs, refusalOfProgramThatWrites)
  }

  /**
   * The output of a check must come back whole. A pipe through `tail` or `grep` hides the failure
   * and the exit code.
   */
  private refusalOfHiddenOutput(): string | null {
    const { command } = this.asked
    const invoked = /(?:nx|pnpm|npm|yarn)\s+([^|]*)/.exec(command)?.[1]?.toLowerCase()
    const isCheck = VERIFICATION_TARGETS.some((target) => invoked?.includes(target) === true)
    if (!isCheck || !command.includes('|')) return null
    return 'Refused: never run checks through `tail` or `grep`, you will not see the exact failure reason and will waste time reading files. Run the command bare.'
  }
}

function firstOf<Judged>(
  all: readonly Judged[],
  refusalOf: (judged: Judged) => string | null,
): string | null {
  return all.map(refusalOf).find((refusal) => refusal !== null) ?? null
}

function refusalOfFlags(program: ShellProgram): string | null {
  const flag = FORBIDDEN_FLAGS.find((forbidden) =>
    program.arguments().some((word) => isFlag(word, forbidden)),
  )
  if (flag !== undefined) return `Refused: the flag ${flag} is forbidden.`
  const variable = [...program.assignments(), ...program.arguments()].find((word) =>
    FORBIDDEN_VARIABLES.test(word),
  )
  if (variable === undefined) return null
  return `Refused: ${variable} changes how git works or turns its hooks off.`
}

function isFlag(word: string, flag: string): boolean {
  return word.startsWith(flag) || (word.length >= SHORTEST_START_OF_A_FLAG && flag.startsWith(word))
}

function refusalOfGitHub(program: ShellProgram): string | null {
  const isRefused = program.callsOf('gh').some(([group = '', command = '']) => {
    const allowed = GITHUB_COMMANDS[group]
    return allowed !== undefined && !allowed.includes(command)
  })
  if (!isRefused) return null
  return 'Refused: the workflow writes to GitHub, not you. You may read an issue with `gh issue view`.'
}

function refusalOfGit(call: GitCall): string | null {
  if (call.hasOwnConfiguration) {
    return 'Refused: use git with the configuration of the repository.'
  }
  if (call.subcommand === 'push') {
    return 'Refused: the workflow pushes the branch and opens the pull request, not you.'
  }
  if (
    call.subcommand === 'commit' &&
    call.arguments.some((word) => COMMIT_WITHOUT_HOOKS.test(word))
  ) {
    return 'Refused: the flag -n is forbidden. A commit has to pass the hooks.'
  }
  if (
    call.subcommand === 'stash' &&
    !STASH_COMMANDS_THAT_READ.includes(call.arguments[0] ?? 'push')
  ) {
    return 'Refused: all worktrees share one stash. Make a commit instead.'
  }
  return null
}

function refusalOfProgramThatWrites(program: ShellProgram): string | null {
  const name = program.name()
  if (SHELLS.includes(name)) return null
  const writes = PROGRAMS_THAT_READ[name]
  if (writes === undefined) {
    return `Refused: you may only read, and ${name} may write. Use git, gh issue view, rg, cat, sed -n, head, tail, ls or find.`
  }
  const flag = program.arguments().find((word) => writes?.test(word) === true)
  if (flag !== undefined) return `Refused: you may only read, and ${name} ${flag} writes.`
  const call = gitCallsOf(program).find(
    (git) => !GIT_COMMANDS_THAT_READ.includes(git.subcommand) && !listsBranches(git),
  )
  if (name !== 'git' || call === undefined) return null
  return `Refused: you may only read, and git ${call.subcommand} may write. Use git log, git show, git diff, git grep or git branch --all.`
}

function listsBranches(call: GitCall): boolean {
  if (call.subcommand !== 'branch') return false
  const names = call.arguments.filter((word) => !word.startsWith('-'))
  const flags = call.arguments.filter((word) => word.startsWith('-'))
  return (
    flags.every((flag) => BRANCH_FLAGS_THAT_LIST.test(flag)) &&
    (names.length === 0 || flags.some((flag) => BRANCH_FLAGS_THAT_TAKE_A_NAME.test(flag)))
  )
}

function gitCallsOf(program: ShellProgram): readonly GitCall[] {
  return program.callsOf('git').map((words) => {
    const values = words.flatMap((word, index) =>
      GIT_FLAGS_WITH_A_VALUE.includes(word) ? [index + 1] : [],
    )
    const start = words.findIndex((word, index) => !word.startsWith('-') && !values.includes(index))
    const [subcommand = '', ...rest] = start === -1 ? [] : words.slice(start)
    const flags = start === -1 ? words : words.slice(0, start)
    return {
      subcommand,
      arguments: rest,
      hasOwnConfiguration: flags.some((flag) => GIT_FLAGS_THAT_CONFIGURE.test(flag)),
    }
  })
}
