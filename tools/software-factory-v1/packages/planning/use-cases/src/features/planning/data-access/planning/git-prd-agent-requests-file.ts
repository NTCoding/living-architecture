import {
  parseAgentRequestsFile,
  type AgentRequestSnapshot,
} from '@software-factory/planning-published-language'
import { join } from 'node:path'
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { z } from 'zod'
import { readFilesystemTextFile } from '../../../../infra/external-clients/node-fs/node-fs-client'
import type { FilesystemFileChange } from '../../../../infra/external-clients/node-fs/node-fs-file-set'
import { GitPrdFileContentError } from './git-prd-file-content-error'
import { readStoredPlanningStage } from './git-prd-stored-stage-names'

const AGENT_REQUESTS_FILE_NAME = 'agent-requests.yml'

const storedRequestsSchema = z.object({
  requests: z.array(z.object({ job: z.string(), stage: z.string() })).optional(),
})

function withStoredStageNames(parsed: unknown): unknown {
  const stored = storedRequestsSchema.safeParse(parsed)
  if (!stored.success || stored.data.requests === undefined) {
    return parsed
  }
  return {
    requests: stored.data.requests.map((request) => ({
      job: request.job,
      stage: readStoredPlanningStage(request.stage) ?? request.stage,
    })),
  }
}

function parseAgentRequestsYaml(filePath: string, content: string): unknown {
  try {
    return parseYaml(content)
  } catch (error) {
    throw new GitPrdFileContentError(
      filePath,
      `the agent requests file is not valid YAML: ${String(error)}`,
    )
  }
}

/** @riviere-role data-access-storage */
export async function readGitPrdAgentRequestsFile(
  directoryPath: string,
): Promise<readonly AgentRequestSnapshot[]> {
  const filePath = join(directoryPath, AGENT_REQUESTS_FILE_NAME)
  const content = await readFilesystemTextFile(filePath)
  if (content === null) {
    return []
  }
  const parsed = parseAgentRequestsFile(
    withStoredStageNames(parseAgentRequestsYaml(filePath, content)),
  )
  if (!parsed.success) {
    throw new GitPrdFileContentError(
      filePath,
      `the agent requests file is invalid: ${parsed.issues.join('; ')}`,
    )
  }
  return parsed.data.requests
}

/** @riviere-role data-access-storage */
export function gitPrdAgentRequestsFileChange(
  agentRequests: readonly AgentRequestSnapshot[],
): FilesystemFileChange {
  return {
    relativePath: AGENT_REQUESTS_FILE_NAME,
    content: stringifyYaml(
      { requests: agentRequests.map((request) => ({ ...request })) },
      { lineWidth: 0 },
    ),
  }
}
