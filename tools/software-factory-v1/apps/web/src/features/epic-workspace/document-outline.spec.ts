import { describe, expect, it } from 'vitest'
import { readDocumentHeadings } from './document-outline'

describe('readDocumentHeadings', () => {
  it('reads every heading the draft holds, in the order it holds them', () => {
    const markdown = [
      '# DDD Expertise',
      '',
      '## Where it appears',
      '',
      '### In planning sessions',
      '',
      '## Who carries it',
    ].join('\n')

    expect(readDocumentHeadings(markdown)).toStrictEqual([
      { level: 1, title: 'DDD Expertise' },
      { level: 2, title: 'Where it appears' },
      { level: 3, title: 'In planning sessions' },
      { level: 2, title: 'Who carries it' },
    ])
  })

  it('keeps a heading that stands inside a fenced code block out of the outline', () => {
    const markdown = [
      '## Scope',
      '',
      '```md',
      '## Not a section, a code sample',
      '```',
      '',
      '## Consequences',
    ].join('\n')

    expect(readDocumentHeadings(markdown)).toStrictEqual([
      { level: 2, title: 'Scope' },
      { level: 2, title: 'Consequences' },
    ])
  })

  it('treats a hash line the codec draws as body text as body text here too', () => {
    expect(readDocumentHeadings('##### Too deep\n\n##\n\n#No space after the hash')).toStrictEqual(
      [],
    )
  })

  it('holds no headings for a draft that has no markdown', () => {
    expect(readDocumentHeadings(undefined)).toStrictEqual([])
  })
})
