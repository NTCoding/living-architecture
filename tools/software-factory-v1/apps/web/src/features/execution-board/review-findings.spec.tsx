import type { ReviewFinding } from '@software-factory/execution-telemetry-published-language'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ReviewFindings } from './review-findings'

const FIXED: ReviewFinding = {
  foundIn: 'AI review 1',
  reviewer: 'bug-scanner',
  place: 'src/save-hashes.ts:42',
  problem: 'Two runs at once can write `hashes.json` at the same time.',
  status: 'fixed',
  fix: 'The second run now waits until the first one is done.',
  url: 'https://github.com/pull/552#discussion_r1',
}
const OPEN: ReviewFinding = {
  foundIn: 'AI review 2',
  reviewer: 'CodeRabbit',
  problem: 'An empty package has no test.',
  status: 'open',
  url: 'https://github.com/pull/552#issuecomment-2',
}

async function openFindings(findings: readonly ReviewFinding[]): Promise<readonly HTMLElement[]> {
  const user = userEvent.setup()
  render(<ReviewFindings findings={findings} />)
  await user.click(screen.getByRole('button', { name: /^Review findings/u }))
  return screen.queryAllByRole('listitem')
}

describe('ReviewFindings', () => {
  it.each([
    { findings: [FIXED], counts: '1 fixed' },
    { findings: [OPEN, FIXED], counts: '1 not fixed · 1 fixed' },
    { findings: [OPEN], counts: '1 not fixed' },
    { findings: [], counts: '' },
  ])('is collapsed with "$counts" next to its title', ({ findings, counts }) => {
    render(<ReviewFindings findings={findings} />)

    const title = screen.getByRole('button', { name: /^Review findings/u })
    expect(title).toHaveAttribute('aria-expanded', 'false')
    expect(title.textContent).toBe(`Review findings${counts}`)
  })

  it('shows the problem, its place, its fix and the comment on GitHub', async () => {
    const [finding] = await openFindings([FIXED])

    expect(finding).toHaveTextContent(
      'bug-scannerfixedAI review 1Two runs at once can write hashes.json at the same time.src/save-hashes.ts:42How it was fixedThe second run now waits until the first one is done.See it on GitHub ↗',
    )
    expect(screen.getByRole('link', { name: 'See it on GitHub ↗' })).toHaveAttribute(
      'href',
      FIXED.url,
    )
  })

  it('shows no fix for a finding that is still open', async () => {
    const [finding] = await openFindings([OPEN])

    expect(finding).toHaveTextContent(
      'CodeRabbitopenAI review 2An empty package has no test.See it on GitHub ↗',
    )
  })

  it.each([
    { status: 'partly-fixed' as const, words: 'partly fixed', title: 'What was fixed' },
    { status: 'not-fixed' as const, words: 'not fixed', title: 'Why it wasn’t fixed' },
  ])('calls a finding "$words"', async ({ status, words, title }) => {
    await openFindings([{ ...FIXED, status }])

    const finding = within(screen.getByRole('listitem'))
    expect(finding.getByText(words)).toBeInTheDocument()
    expect(finding.getByText(title)).toBeInTheDocument()
  })

  it('says that nobody found anything', async () => {
    await openFindings([])

    expect(screen.getByText('No findings yet.')).toBeInTheDocument()
  })
})
