import { z } from 'zod'
import {
  readOptionalJsonFile,
  writeJsonFile,
} from '../../../../infra/external-clients/node-fs/json-file-client'
import { parseGitHubIssueRecord } from '../../../../infra/external-clients/github-cli/github-issue'
import { parseGitHubPullRequestRecords } from '../../../../infra/external-clients/github-cli/github-pull-request'
import type {
  StandInGhRecords,
  StandInGhStore,
} from '../../../../infra/external-clients/github-cli/stand-in-gh'

const recordsSchema: z.ZodType<StandInGhRecords> = z.object({
  issues: z.array(
    z.unknown().transform((issue, context) => {
      const record = parseGitHubIssueRecord(issue)
      const body = z.object({ body: z.string() }).safeParse(issue)
      if (record.success && body.success) {
        return { ...record.data, body: body.data.body }
      }
      context.addIssue({ code: 'custom', message: 'is not an issue gh would print' })
      return z.NEVER
    }),
  ),
  pullRequests: z.unknown().transform((pullRequests, context) => {
    const records = parseGitHubPullRequestRecords(pullRequests)
    if (records.success) {
      return records.data
    }
    context.addIssue({ code: 'custom', message: records.issues.join('; ') })
    return z.NEVER
  }),
  milestones: z.array(z.string()),
  closedMilestones: z.array(z.string()),
  labels: z.array(z.string()),
  branches: z.array(
    z.object({
      name: z.string(),
      head: z.string(),
      files: z.array(z.object({ path: z.string(), id: z.string() })),
      pullRequestNumber: z.number().optional(),
    }),
  ),
})

/** @riviere-role data-access-error */
export class InvalidStandInGhFileError extends Error {
  constructor(filePath: string, reason: string) {
    super(`"${filePath}" doesn't have the records of the stand-in for gh: ${reason}`)
    this.name = 'InvalidStandInGhFileError'
  }
}

/**
 * @riviere-role data-access-storage
 * The records of the stand-in for gh in one JSON file, which starts from the records it is given.
 */
export class StandInGhJsonFile implements StandInGhStore {
  constructor(
    private readonly filePath: string,
    private readonly startingRecords: StandInGhRecords,
  ) {}

  read(): StandInGhRecords {
    const written = readOptionalJsonFile(this.filePath)
    if (written === null) {
      return this.startingRecords
    }
    const records = recordsSchema.safeParse(written)
    if (!records.success) {
      throw new InvalidStandInGhFileError(this.filePath, records.error.message)
    }
    return records.data
  }

  write(records: StandInGhRecords): void {
    writeJsonFile(this.filePath, records)
  }
}
