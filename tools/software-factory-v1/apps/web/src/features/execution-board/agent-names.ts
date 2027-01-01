import type { ReviewerName } from '@software-factory/execution-telemetry-published-language'

const REVIEWER_NAMES: Readonly<Record<ReviewerName, string>> = {
  arch: 'Architecture review',
  'code-review': 'Code review',
  bugs: 'Bug review',
  'task-check': 'Ticket check',
  coderabbit: 'CodeRabbit',
}

const AGENT_NAMES: Readonly<Record<string, string>> = {
  'architecture-review': REVIEWER_NAMES.arch,
  'code-review': REVIEWER_NAMES['code-review'],
  'bug-scanner': REVIEWER_NAMES.bugs,
  'task-check': REVIEWER_NAMES['task-check'],
  'observational-memory-observer': 'Note keeper',
  'observational-memory-reflector': 'Note summary',
}

const TOOL_NAMES: Readonly<Record<string, string>> = {
  mastra_workspace_execute_command: 'Run a command',
  mastra_workspace_get_process_output: 'Read the output of a command',
  mastra_workspace_read_file: 'Read a file',
  mastra_workspace_write_file: 'Write a file',
  mastra_workspace_edit_file: 'Edit a file',
  mastra_workspace_list_files: 'List files',
  mastra_workspace_grep: 'Search the code',
}

function inWords(identifier: string): string {
  const words = identifier.replaceAll(/[-_]+/g, ' ')
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`
}

/**
 * The page shows a reviewer in its list of reviews and in the conversation, with the same words.
 * @riviere-role ui-state-hook
 */
export function reviewerName(reviewer: ReviewerName): string {
  return REVIEWER_NAMES[reviewer]
}

/** @riviere-role ui-state-hook */
export function agentName(agentId: string): string {
  return AGENT_NAMES[agentId] ?? inWords(agentId)
}

/** @riviere-role ui-state-hook */
export function toolName(toolId: string): string {
  return TOOL_NAMES[toolId] ?? inWords(toolId)
}
