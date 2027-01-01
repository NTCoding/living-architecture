import { z } from 'zod'
import type { CommandOutput, CommandRequest } from '../process/run-command'
import { ghOutput } from './github'

const ISSUE_SCHEMA = z.object({ title: z.string(), body: z.string().nullable() })

/** @riviere-role external-client-model */
export interface GithubIssue {
  readonly title: string
  readonly body: string
}

/** @riviere-role external-client-service */
export async function readGithubIssue(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  request: { readonly workingDirectory: string; readonly issueNumber: number },
): Promise<GithubIssue> {
  const output = await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: ['issue', 'view', String(request.issueNumber), '--json', 'title,body'],
  })
  const issue = ISSUE_SCHEMA.parse(JSON.parse(output))
  if (issue.body === null) return { title: issue.title, body: '' }
  return { title: issue.title, body: issue.body }
}
