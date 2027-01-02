import { describe, expect, it } from 'vitest'
import { parseMastraToolName, parseMastraToolSubject } from './mastra-tool-input'

describe('parseMastraToolName', () => {
  it.each([
    { toolName: 'mastra_workspace_read_file', expected: 'read_file' },
    { toolName: 'ask_user', expected: 'ask_user' },
  ])('reads $toolName as $expected', ({ toolName, expected }) => {
    expect(parseMastraToolName(toolName)).toBe(expected)
  })
})

describe('parseMastraToolSubject', () => {
  it.each([
    { input: { command: 'git status', path: '.' }, subject: 'git status' },
    { input: { pattern: 'parseQuery', path: 'src' }, subject: 'parseQuery' },
    { input: { path: 'src/query.ts' }, subject: 'src/query.ts' },
    { input: { pid: '71400' }, subject: undefined },
    { input: null, subject: undefined },
  ])('reads $subject from $input', ({ input, subject }) => {
    expect(parseMastraToolSubject(input)).toBe(subject)
  })
})
