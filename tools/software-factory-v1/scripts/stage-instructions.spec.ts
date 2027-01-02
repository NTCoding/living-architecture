import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PLANNING_STAGES, type PlanningStage } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import {
  commentRulesOf,
  interviewRulesOf,
  issueRulesOf,
  sharedRulesOf,
  STAGE_INSTRUCTIONS_DIRECTORY,
  stageHasStageFile,
  stageRulesOf,
} from './stage-instructions'

const STAGES_THAT_ASK: readonly PlanningStage[] = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery-planning',
]
const STAGES_THAT_ASK_NOTHING = PLANNING_STAGES.filter((stage) => !STAGES_THAT_ASK.includes(stage))

function directoryWith(file: string, markdown: string): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'factory-stage-instructions-'))
  writeFileSync(path.join(directory, file), markdown)
  return directory
}

describe('stageRulesOf', () => {
  it.each(STAGES_THAT_ASK)('returns the whole stage file of %s', (stage) => {
    const directory = directoryWith(`${stage}.md`, `# The rules of ${stage}\n`)

    expect(stageRulesOf(stage, directory)).toBe(`# The rules of ${stage}\n`)
  })

  it.each(STAGES_THAT_ASK_NOTHING)('returns undefined for %s', (stage) => {
    expect(stageRulesOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)).toBeUndefined()
  })

  it('throws an error about problem-definition.md when that file does not exist', () => {
    expect(() => stageRulesOf('problem-definition', tmpdir())).toThrow(/problem-definition\.md/u)
  })
})

describe('the rules for a kind of work', () => {
  it.each([
    { work: 'every stage', file: 'shared-rules.md', rulesOf: sharedRulesOf },
    { work: 'a round of questions', file: 'interviewing.md', rulesOf: interviewRulesOf },
    { work: 'a reply to a comment', file: 'comment-replies.md', rulesOf: commentRulesOf },
    { work: 'a GitHub issue', file: 'task-creation.md', rulesOf: issueRulesOf },
  ])('are the whole of $file for $work', ({ file, rulesOf }) => {
    expect(rulesOf(directoryWith(file, `# ${file}\n`))).toBe(`# ${file}\n`)
  })
})

describe('stageHasStageFile', () => {
  it.each(STAGES_THAT_ASK)('returns true for %s', (stage) => {
    expect(stageHasStageFile(stage)).toBe(true)
  })

  it.each(STAGES_THAT_ASK_NOTHING)('returns false for %s', (stage) => {
    expect(stageHasStageFile(stage)).toBe(false)
  })
})
