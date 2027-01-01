import { describe, expect, it } from 'vitest'
import { answerFieldsIn, previewOf } from './agent-answer'

describe('answerFieldsIn', () => {
  it('finds no fields in an answer that is normal text', () => {
    expect(answerFieldsIn('The change is good.')).toBeUndefined()
  })

  it('finds no fields in data that is broken', () => {
    expect(answerFieldsIn('{"verdict": }')).toBeUndefined()
  })

  it('gives every field a label in words', () => {
    const fields = answerFieldsIn('{"reviewVerdict": "OPEN_FEEDBACK", "files-changed": 3}')

    expect(fields).toStrictEqual([
      {
        key: 'reviewVerdict',
        label: 'Review verdict',
        value: { kind: 'text', text: 'Has comments' },
      },
      { key: 'files-changed', label: 'Files changed', value: { kind: 'text', text: '3' } },
    ])
  })

  it('reads the answer inside a block of code', () => {
    const fields = answerFieldsIn('```json\n{"approved": true, "blocked": false}\n```')

    expect(fields?.map((field) => field.value)).toStrictEqual([
      { kind: 'text', text: 'Yes' },
      { kind: 'text', text: 'No' },
    ])
  })

  it('reads an answer with a backslash that it does not need', () => {
    const fields = answerFieldsIn(String.raw`{"summary": "It\'s done.\nNext."}`)

    expect(fields?.[0]?.value).toStrictEqual({ kind: 'text', text: "It's done.\nNext." })
  })

  it('knows when a field holds nothing', () => {
    const fields = answerFieldsIn('{"findings": [], "reason": null, "note": "  "}')

    expect(fields?.map((field) => field.value.kind)).toStrictEqual([
      'nothing',
      'nothing',
      'nothing',
    ])
  })

  it('keeps the lists and the parts inside them', () => {
    const fields = answerFieldsIn('{"findings": [{"file": "a.ts"}]}')

    expect(fields?.[0]?.value).toStrictEqual({
      kind: 'list',
      items: [
        {
          kind: 'fields',
          fields: [{ key: 'file', label: 'File', value: { kind: 'text', text: 'a.ts' } }],
        },
      ],
    })
  })
})

describe('previewOf', () => {
  it('shows the first paragraph without the signs that are only for the agents', () => {
    expect(previewOf('<task>\n## Review the `plan`\n</task>\n\nMore text')).toBe('Review the plan')
  })

  it('shortens a long text after a whole word', () => {
    const preview = previewOf('word '.repeat(100))

    expect(preview.endsWith('word…')).toBe(true)
    expect(preview.length).toBeLessThanOrEqual(221)
  })

  it('shows the first text of the data that reads like a sentence', () => {
    const answer = JSON.stringify({
      model: 'small',
      risks: [],
      findings: [{ line: 12, text: 'This name explains nothing.' }, { line: 40 }],
      summary: 'The change is good.',
    })

    expect(previewOf(answer)).toBe('This name explains nothing.')
  })

  it.each([
    {
      situation: 'a text that is shorter than a sentence',
      answer: '{"model": "small"}',
      preview: 'small',
    },
    { situation: 'no text at all', answer: '{"risks": []}', preview: 'An answer without text' },
  ])('shows “$preview” for data with $situation', ({ answer, preview }) => {
    expect(previewOf(answer)).toBe(preview)
  })
})
