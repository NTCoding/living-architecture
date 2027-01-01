import { describe, expect, it } from 'vitest'
import { agentName, toolName } from './agent-names'

describe('agentName', () => {
  it.each([
    { agentId: 'bug-scanner', name: 'Bug review' },
    { agentId: 'task-check', name: 'Ticket check' },
    { agentId: 'observational-memory-observer', name: 'Note keeper' },
    { agentId: 'release_notes-writer', name: 'Release notes writer' },
    { agentId: '', name: '' },
  ])('calls the agent “$agentId” “$name”', ({ agentId, name }) => {
    expect(agentName(agentId)).toBe(name)
  })
})

describe('toolName', () => {
  it.each([
    { toolId: 'mastra_workspace_grep', name: 'Search the code' },
    { toolId: 'mastra_workspace_execute_command', name: 'Run a command' },
    { toolId: 'ask_user', name: 'Ask user' },
  ])('calls the tool “$toolId” “$name”', ({ toolId, name }) => {
    expect(toolName(toolId)).toBe(name)
  })
})
