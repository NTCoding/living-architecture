import { describe, expect, it } from 'vitest'
import { RepositoryInstructions } from './repository-instructions'
import { RequiredReading } from './agents/required-reading'
import { Reviewers } from './agents/reviewer'

const DOCUMENT = /(?<![\w/.-])\/?((?:docs|\.riviere)\/[\w./-]+)/g

function foldersOf(text: string): readonly string[] {
  return [...text.matchAll(DOCUMENT)].map(([, document = 'no document']) =>
    document.slice(0, document.indexOf('/')),
  )
}

describe('RepositoryInstructions', () => {
  it('has the guidance for agents in every folder', () => {
    expect(RepositoryInstructions.singleton().fileNames()).toStrictEqual(['AGENTS.md', 'CLAUDE.md'])
  })

  it('has every document that the agents have to read', () => {
    const briefs = [
      RequiredReading.singleton().beforeWork(),
      ...Reviewers.singleton()
        .all()
        .map((reviewer) => reviewer.brief()),
    ].join('\n')

    expect(RepositoryInstructions.singleton().folders()).toStrictEqual(
      expect.arrayContaining([...new Set(foldersOf(briefs))]),
    )
  })
})
