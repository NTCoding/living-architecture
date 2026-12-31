import type {
  GitHubCommandOutput,
  GitHubCommandRunner,
  GitHubIssueBodyRecord,
  GitHubIssueRecord,
  GitHubPullRequestRecord,
} from './github-cli-model'

const REPOSITORY_URL = 'https://github.com/living-architecture/living-architecture'
const STAND_IN_PERSON = 'you'

/** @riviere-role external-client-model */
export interface StandInGhIssueRecord extends GitHubIssueRecord, GitHubIssueBodyRecord {}

/** @riviere-role external-client-model */
export interface StandInGhRecords {
  readonly issues: readonly StandInGhIssueRecord[]
  readonly pullRequests: readonly GitHubPullRequestRecord[]
  readonly milestones: readonly string[]
  readonly closedMilestones: readonly string[]
  readonly labels: readonly string[]
}

/** @riviere-role external-client-model */
export interface StandInGhStore {
  read(): StandInGhRecords
  write(records: StandInGhRecords): void
}

type StandInGhCommand = (args: readonly string[]) => GitHubCommandOutput

/**
 * @riviere-role external-client-service
 * Answers the gh commands the factory runs from records of its own, so a sandbox runs the same code
 * as a real repository and never reaches GitHub. A command it doesn't know fails, as it does in gh.
 */
export class StandInGh implements GitHubCommandRunner {
  private readonly commands: readonly {
    readonly starts: readonly string[]
    readonly run: StandInGhCommand
  }[] = [
    { starts: ['issue', 'list'], run: (args) => this.listIssues(args) },
    { starts: ['issue', 'view'], run: (args) => this.viewIssue(args) },
    { starts: ['issue', 'create'], run: (args) => this.createIssue(args) },
    { starts: ['issue', 'edit'], run: (args) => this.assignIssue(args) },
    { starts: ['pr', 'list'], run: (args) => this.listPullRequests(args) },
    { starts: ['label', 'list'], run: () => this.listLabels() },
    { starts: ['label', 'create'], run: (args) => this.createLabel(args) },
    { starts: ['api', '-X', 'POST'], run: (args) => this.createMilestone(args) },
    { starts: ['api', '-X', 'PATCH'], run: (args) => this.closeMilestone(args) },
    { starts: ['api'], run: () => this.listMilestones() },
  ]

  constructor(
    private readonly store: StandInGhStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  static fromRecords(records: StandInGhRecords): StandInGh {
    const held = { records }
    return new StandInGh({
      read: () => held.records,
      write: (changed) => {
        held.records = changed
      },
    })
  }

  async runGhCommand(args: readonly string[]): Promise<GitHubCommandOutput> {
    const command = this.commands.find((candidate) =>
      candidate.starts.every((word, position) => args[position] === word),
    )
    return command === undefined
      ? failed(`the stand-in for gh does not know "gh ${args.join(' ')}"`)
      : command.run(args)
  }

  private listIssues(args: readonly string[]): GitHubCommandOutput {
    const milestone = valueAfter('--milestone', args)
    const { issues } = this.store.read()
    return printed(
      milestone === undefined
        ? issues.filter((issue) => issue.state === 'OPEN')
        : issues.filter((issue) => issue.milestone?.title === milestone),
    )
  }

  private assignIssue(args: readonly string[]): GitHubCommandOutput {
    const records = this.store.read()
    const isAssigned = (issue: StandInGhIssueRecord): boolean => String(issue.number) === args[2]
    if (!records.issues.some(isAssigned)) {
      return failed(`no issue ${String(args[2])}`)
    }
    this.store.write({
      ...records,
      issues: records.issues.map((issue) =>
        isAssigned(issue) ? { ...issue, assignees: [{ login: STAND_IN_PERSON }] } : issue,
      ),
    })
    return succeeded('')
  }

  private viewIssue(args: readonly string[]): GitHubCommandOutput {
    const issue = this.store.read().issues.find((candidate) => String(candidate.number) === args[2])
    return issue === undefined ? failed(`no issue ${String(args[2])}`) : printed(issue)
  }

  private createIssue(args: readonly string[]): GitHubCommandOutput {
    const records = this.store.read()
    const milestone = String(valueAfter('--milestone', args))
    const labels = args.filter((_arg, position) => args[position - 1] === '--label')
    if (!records.milestones.includes(milestone)) {
      return failed(`could not add to milestone '${milestone}': '${milestone}' not found`)
    }
    const unknownLabel = labels.find((label) => !records.labels.includes(label))
    if (unknownLabel !== undefined) {
      return failed(`could not add label: '${unknownLabel}' not found`)
    }
    const number = Math.max(0, ...records.issues.map((issue) => issue.number)) + 1
    const url = `${REPOSITORY_URL}/issues/${String(number)}`
    this.store.write({
      ...records,
      issues: [
        ...records.issues,
        {
          number,
          title: String(valueAfter('--title', args)),
          body: String(valueAfter('--body', args)),
          state: 'OPEN',
          url,
          labels: labels.map((name) => ({ name })),
          assignees: [],
          milestone: { title: milestone },
          updatedAt: this.now().toISOString(),
        },
      ],
    })
    return succeeded(`${url}\n`)
  }

  private listPullRequests(args: readonly string[]): GitHubCommandOutput {
    const { pullRequests } = this.store.read()
    return printed(
      valueAfter('--state', args) === 'open'
        ? pullRequests.filter((pullRequest) => pullRequest.state === 'OPEN')
        : pullRequests,
    )
  }

  private listLabels(): GitHubCommandOutput {
    return printed(this.store.read().labels.map((name) => ({ name })))
  }

  private createLabel(args: readonly string[]): GitHubCommandOutput {
    const records = this.store.read()
    this.store.write({ ...records, labels: [...records.labels, String(args[2])] })
    return succeeded('')
  }

  private listMilestones(): GitHubCommandOutput {
    const numberedTitles = this.store
      .read()
      .milestones.map((title, position) => `${String(position + 1)}\t${title}`)
    return succeeded(`${numberedTitles.join('\n')}\n`)
  }

  private createMilestone(args: readonly string[]): GitHubCommandOutput {
    const records = this.store.read()
    const title = String(valueAfter('-f', args)).replace('title=', '')
    this.store.write({ ...records, milestones: [...records.milestones, title] })
    return printed({ title })
  }

  private closeMilestone(args: readonly string[]): GitHubCommandOutput {
    const records = this.store.read()
    const milestoneNumber = Number(String(args[3]).split('/').at(-1))
    const title = records.milestones[milestoneNumber - 1]
    if (title === undefined) {
      return failed(`no milestone ${String(milestoneNumber)}`)
    }
    this.store.write({ ...records, closedMilestones: [...records.closedMilestones, title] })
    return printed({ title, state: 'closed' })
  }
}

function valueAfter(flag: string, args: readonly string[]): string | undefined {
  const position = args.indexOf(flag)
  return position === -1 ? undefined : args[position + 1]
}

function printed(value: unknown): GitHubCommandOutput {
  return succeeded(JSON.stringify(value))
}

function succeeded(stdout: string): GitHubCommandOutput {
  return { exitCode: 0, stdout, stderr: '' }
}

function failed(stderr: string): GitHubCommandOutput {
  return { exitCode: 1, stdout: '', stderr }
}
