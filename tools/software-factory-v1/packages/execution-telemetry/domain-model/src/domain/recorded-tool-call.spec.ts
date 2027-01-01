import { describe, expect, it } from 'vitest'
import { RecordedToolCall } from './recorded-tool-call'

type Recording = Parameters<typeof RecordedToolCall.fromRecording>[0]

function toolCallWith(recording: Partial<Recording>): RecordedToolCall {
  return RecordedToolCall.fromRecording({
    toolName: 'read_file',
    startedAt: '2026-10-26T19:01:00.000Z',
    endedAt: '2026-10-26T19:01:00.250Z',
    subject: 'src/query.ts',
    ...recording,
  })
}

describe('RecordedToolCall', () => {
  describe('activity', () => {
    it.each([
      { toolName: 'execute_command', subject: 'git status', doing: 'Running a command' },
      { toolName: 'execute_command', subject: 'pnpm nx test cli', doing: 'Running the tests' },
      { toolName: 'execute_command', subject: 'pnpm test', doing: 'Running the tests' },
      {
        toolName: 'execute_command',
        subject: 'cd apps/cli && npx vitest run 2>&1 | tail -40',
        doing: 'Running the tests',
      },
      {
        toolName: 'execute_command',
        subject: 'pnpm nx run-many -t lint,test -p cli',
        doing: 'Running the tests',
      },
      {
        toolName: 'execute_command',
        subject: 'git add cli.spec.ts && git commit -m "test(cli): build the JSON"',
        doing: 'Running a command',
      },
      {
        toolName: 'execute_command',
        subject: 'find apps/cli/test-output -name "*.json"',
        doing: 'Running a command',
      },
      { toolName: 'execute_command', subject: undefined, doing: 'Running a command' },
      { toolName: 'read_file', subject: 'src/query.ts', doing: 'Reading a file' },
      { toolName: 'grep', subject: 'parseQuery', doing: 'Searching the code' },
      { toolName: 'ask_user', subject: undefined, doing: 'Using a tool' },
    ])('is "$doing" while $toolName works on $subject', ({ toolName, subject, doing }) => {
      expect(toolCallWith({ toolName, subject, endedAt: null }).activity().doing).toBe(doing)
    })

    it('says that the agent thinks after the tool has ended', () => {
      expect(toolCallWith({}).activity()).toStrictEqual({
        doing: 'The agent is thinking. It last read a file',
        subject: 'src/query.ts',
      })
    })

    it('has no subject when the tool got none', () => {
      expect(toolCallWith({ subject: undefined }).activity()).not.toHaveProperty('subject')
    })
  })

  describe('isSince', () => {
    it.each([
      { startedAt: '2026-10-26T19:01:00.000Z', isSince: true },
      { startedAt: '2026-10-26T19:01:00.001Z', isSince: false },
    ])('is $isSince for $startedAt', ({ startedAt, isSince }) => {
      expect(toolCallWith({}).isSince(startedAt)).toBe(isSince)
    })
  })

  describe('toEntry', () => {
    it('contains when the tool started, how long it took and what it got', () => {
      expect(toolCallWith({}).toEntry(3)).toStrictEqual({
        index: 3,
        toolName: 'read_file',
        durationMs: 250,
        startedAt: '2026-10-26T19:01:00.000Z',
        subject: 'src/query.ts',
      })
    })

    it('has no duration while the agent still uses the tool', () => {
      expect(toolCallWith({ endedAt: null }).toEntry(1).durationMs).toBeUndefined()
    })

    it('has no subject when the tool got none', () => {
      expect(toolCallWith({ subject: undefined }).toEntry(1)).not.toHaveProperty('subject')
    })
  })
})
