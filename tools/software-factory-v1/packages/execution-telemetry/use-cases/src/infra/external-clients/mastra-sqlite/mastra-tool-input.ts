import { z } from 'zod'

const WORKSPACE_TOOL_PREFIX = 'mastra_workspace_'

const toolInputSchema = z.object({
  command: z.string().min(1).optional(),
  pattern: z.string().min(1).optional(),
  path: z.string().min(1).optional(),
})

/**
 * The tool name without the prefix that Mastra gives to all tools of a workspace.
 * @riviere-role external-client-service
 */
export function parseMastraToolName(toolName: string): string {
  return toolName.replace(WORKSPACE_TOOL_PREFIX, '')
}

/**
 * What the tool worked on: the command that it ran, the words that it searched for or the file.
 * @riviere-role external-client-service
 */
export function parseMastraToolSubject(input: unknown): string | undefined {
  const parsed = toolInputSchema.safeParse(input).data
  return parsed?.command ?? parsed?.pattern ?? parsed?.path
}
