import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  createCanonicalIssueFixtures,
  GitHubCliFilesClient,
  StandInGh,
  type StandInGhRecords,
} from '../../../../../index'
import {
  GetPlanOnGitHub,
  PlanDirectory,
  PlanOnGitHubLoader,
  PlanPullRequestStorage,
} from '../../../../../node'

const PLANS_PATH = 'planning/PRDs'
const IDEAS_PATH = 'project-memory/ideas'
const FIRST_STORED_AT = Date.parse('2026-12-31T10:15:30.000Z')

export const EPIC_SLUG = 'invoice-export'

export const REPOSITORY_PATH_OF_PLAN = `${PLANS_PATH}/${EPIC_SLUG}`

/** A checkout with a factory in it, and the stand-in for the GitHub repository it came from. */
export class PlanCheckout {
  private readonly root = mkdtempSync(path.join(tmpdir(), 'sf-plan-on-github-'))
  private records: StandInGhRecords = createCanonicalIssueFixtures()
  private millisecondsPassed = 0
  private readonly github = new GitHubCliFilesClient(
    new StandInGh({
      read: () => this.records,
      write: (records) => {
        this.records = records
      },
    }),
  )

  constructor() {
    mkdirSync(path.join(this.root, '.git'))
    mkdirSync(this.plansDirectory(), { recursive: true })
  }

  plansDirectory(): string {
    return path.join(this.root, PLANS_PATH)
  }

  write(fileName: string, contents: string): void {
    const filePath = path.join(this.plansDirectory(), EPIC_SLUG, fileName)
    mkdirSync(path.dirname(filePath), { recursive: true })
    writeFileSync(filePath, contents)
  }

  writeIdea(slug: string, contents: string): void {
    const filePath = path.join(this.root, IDEAS_PATH, slug, 'idea.md')
    mkdirSync(path.dirname(filePath), { recursive: true })
    writeFileSync(filePath, contents)
  }

  delete(fileName: string): void {
    rmSync(path.join(this.plansDirectory(), EPIC_SLUG, fileName))
  }

  query(): GetPlanOnGitHub {
    return new GetPlanOnGitHub(
      new PlanOnGitHubLoader(this.github, new PlanDirectory(this.plansDirectory())),
    )
  }

  storage(): PlanPullRequestStorage {
    return new PlanPullRequestStorage(this.github, new PlanDirectory(this.plansDirectory()), () =>
      this.laterEachTime(),
    )
  }

  private laterEachTime(): Date {
    const instant = new Date(FIRST_STORED_AT + this.millisecondsPassed)
    this.millisecondsPassed += 1
    return instant
  }

  pullRequestTitles(): readonly string[] {
    return this.records.pullRequests
      .filter((pullRequest) =>
        this.records.branches.some((branch) => branch.pullRequestNumber === pullRequest.number),
      )
      .map((pullRequest) => pullRequest.title)
  }

  filesOnBranch(name: string): readonly string[] {
    return this.records.branches
      .filter((branch) => branch.name === name)
      .flatMap((branch) => branch.files.map((file) => file.path))
      .toSorted((first, second) => first.localeCompare(second))
  }

  branchNames(): readonly string[] {
    return this.records.branches.map((branch) => branch.name)
  }

  mergePullRequest(): void {
    const merged = this.records.branches.filter((branch) => branch.pullRequestNumber !== undefined)
    this.records = {
      ...this.records,
      pullRequests: this.records.pullRequests.filter(
        ({ number }) => !merged.some((branch) => branch.pullRequestNumber === number),
      ),
      branches: [{ name: 'main', head: 'main-2', files: merged.flatMap((branch) => branch.files) }],
    }
  }

  remove(): void {
    rmSync(this.root, { recursive: true, force: true })
  }
}
