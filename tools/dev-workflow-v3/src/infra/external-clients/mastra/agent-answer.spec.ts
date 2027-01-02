import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { readAgentAnswer } from './agent-answer'

const SCHEMA = z.object({ plan: z.string().min(1) })

describe('readAgentAnswer', () => {
  it.each([
    ['only the object', '{"plan":"do it"}'],
    ['the object in a code block', '```json\n{"plan":"do it"}\n```'],
    ['words around the object', 'This is the plan: {"plan":"do it"} Done.'],
  ])('reads %s', (_case, text) => {
    expect(readAgentAnswer(SCHEMA, text)).toStrictEqual({ kind: 'data', data: { plan: 'do it' } })
  })

  it('reads an escaped character that JSON does not allow as the character itself', () => {
    expect(readAgentAnswer(SCHEMA, String.raw`{"plan":"run \`pnpm verify\`"}`)).toStrictEqual({
      kind: 'data',
      data: { plan: 'run `pnpm verify`' },
    })
  })

  it('keeps the escaped characters that JSON allows', () => {
    expect(
      readAgentAnswer(SCHEMA, String.raw`{"plan":"join('\\n') and \"quotes\"\nnext"}`),
    ).toStrictEqual({
      kind: 'data',
      data: { plan: String.raw`join('\n') and "quotes"` + '\nnext' },
    })
  })

  it('names the field that does not fit the schema', () => {
    expect(readAgentAnswer(SCHEMA, '{"plan":["do it"]}')).toStrictEqual({
      kind: 'unusable',
      reason: 'plan: Expected string, received array',
    })
  })

  it.each([
    ['there is no object', 'I did it.'],
    ['the object is not complete', '{"plan":"do it'],
  ])('gives the error of the JSON when %s', (_case, text) => {
    expect(readAgentAnswer(SCHEMA, text)).toStrictEqual({
      kind: 'unusable',
      reason: 'SyntaxError: Unexpected end of JSON input',
    })
  })
})
