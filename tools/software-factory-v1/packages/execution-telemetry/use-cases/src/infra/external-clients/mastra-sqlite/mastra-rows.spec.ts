import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { MastraRowParseError, parseMastraRows } from './mastra-rows'

const threadRowSchema = z.object({ threadId: z.string().min(1) })

describe('parseMastraRows', () => {
  it('returns the rows that match the schema', () => {
    expect(
      parseMastraRows(threadRowSchema, 'thread ids', [{ threadId: 'issue-501-planner' }]),
    ).toStrictEqual([{ threadId: 'issue-501-planner' }])
  })

  it('throws an error that contains the field of a row that does not match', () => {
    expect(() => parseMastraRows(threadRowSchema, 'thread ids', [{ threadId: 501 }])).toThrow(
      new MastraRowParseError(
        'thread ids',
        'threadId: Invalid input: expected string, received number',
      ),
    )
  })
})
