import { describe, expect, it } from 'vitest'
import { htmlToMarkdown, markdownToHtml } from './markdown-codec'

describe('markdown codec headings', () => {
  it('reads a milestone as a third level heading and its deliverables one level deeper', () => {
    const markdown = [
      '### M1: One that shows the waiting epic',
      '',
      '#### D1.1: The badge agrees with the list I kept by hand',
    ].join('\n')

    expect(markdownToHtml(markdown)).toBe(
      '<h3>M1: One that shows the waiting epic</h3>' +
        '<h4>D1.1: The badge agrees with the list I kept by hand</h4>',
    )
  })

  it('writes every heading level it read back with the hashes it came from', () => {
    const markdown = [
      '# Title',
      '',
      '## Section',
      '',
      '### Milestone',
      '',
      '#### Deliverable',
    ].join('\n')

    expect(htmlToMarkdown(markdownToHtml(markdown))).toBe(markdown)
  })

  it('leaves a fifth level hash line as body text, because the planning documents nest no deeper', () => {
    expect(markdownToHtml('##### Too deep')).toBe('<p>##### Too deep</p>')
  })
})
