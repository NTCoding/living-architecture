import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PLANNING_STAGES, type PlanningStage } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import {
  STAGE_INSTRUCTIONS_DIRECTORY,
  stageHasStageFile,
  stageInstructionsOf,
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
const STAGES_WITH_APPROVAL_CHECKS: readonly PlanningStage[] = ['prd', 'architecture']

function instructionsDirectoryHolding(files: Readonly<Record<string, string>>): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'factory-stage-instructions-'))
  for (const [file, markdown] of Object.entries(files)) {
    writeFileSync(path.join(directory, file), markdown)
  }
  return directory
}

function objectivesOfAFileWithStatusLines(): string | undefined {
  const directory = instructionsDirectoryHolding({
    'problem-definition.md': [
      '# problem-definition',
      '',
      'Write the file with this structure:',
      '',
      '```markdown',
      '# Problem Definition: <title>',
      '',
      '**Status:** Draft',
      '```',
      '',
      '## Completion rule',
      '',
      '1. `problem-definition.md` exists',
      '2. its header contains `**Status:** Approved`',
    ].join('\n'),
  })
  return stageInstructionsOf('problem-definition', directory)?.objectives
}

describe('stageInstructionsOf', () => {
  it('reads the objectives of problem definition from its stage file', () => {
    const directory = instructionsDirectoryHolding({
      'problem-definition.md': '# problem-definition\n\n### W1 — Who\n',
    })

    expect(stageInstructionsOf('problem-definition', directory)).toStrictEqual({
      objectives:
        '# problem-definition\n\n### W1 — Who\n\nThe page that shows this document owns its status: the person approves it there, and nothing you write changes it. Write no status line and no approval line of your own, whatever shape this instruction shows them in.\n',
      approvalChecks: undefined,
    })
  })

  it('reads prd-approval.md into approvalChecks for prd stage', () => {
    const directory = instructionsDirectoryHolding({
      'prd-drafting.md': '# prd-drafting\n',
      'prd-approval.md': '# prd-approval\n',
    })

    expect(stageInstructionsOf('prd', directory)?.approvalChecks).toBe('# prd-approval\n')
  })

  it('reads architecture-approval.md into approvalChecks for architecture stage', () => {
    const directory = instructionsDirectoryHolding({
      'architecture-drafting.md': '# architecture-drafting\n',
      'architecture-approval.md': '# architecture-approval\n',
    })

    expect(stageInstructionsOf('architecture', directory)?.approvalChecks).toBe(
      '# architecture-approval\n',
    )
  })

  it('leaves the status lines out of the objectives', () => {
    expect(objectivesOfAFileWithStatusLines()).not.toContain('**Status:**')
  })

  it('keeps the lines beside a status line in the objectives', () => {
    expect(objectivesOfAFileWithStatusLines()).toContain('# Problem Definition: <title>')
    expect(objectivesOfAFileWithStatusLines()).toContain('1. `problem-definition.md` exists')
  })

  it('states in the objectives that the page owns the status of the document', () => {
    const directory = instructionsDirectoryHolding({
      'problem-definition.md': '# problem-definition',
    })

    expect(stageInstructionsOf('problem-definition', directory)?.objectives).toContain(
      'The page that shows this document owns its status: the person approves it there, and nothing you write changes it.',
    )
  })

  it('leaves the status line out of the approval checks', () => {
    const directory = instructionsDirectoryHolding({
      'prd-drafting.md': '# prd-drafting',
      'prd-approval.md': '# prd-approval\n\n**Status:** Approved\n',
    })

    expect(stageInstructionsOf('prd', directory)?.approvalChecks).toBe('# prd-approval\n\n')
  })

  it.each(STAGES_THAT_ASK)('returns the objectives of %s without a status line', (stage) => {
    expect(stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)?.objectives).not.toContain(
      '**Status:**',
    )
  })

  it.each(STAGES_WITH_APPROVAL_CHECKS)(
    'returns the approval checks of %s without a status line',
    (stage) => {
      expect(
        stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)?.approvalChecks,
      ).not.toContain('**Status:**')
    },
  )

  it.each(STAGES_THAT_ASK)('returns the objectives of %s from its stage file', (stage) => {
    expect(stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)?.objectives).toMatch(/^# /u)
  })

  it.each(STAGES_THAT_ASK_NOTHING)('returns undefined for %s', (stage) => {
    expect(stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)).toBeUndefined()
  })

  it.each(STAGES_WITH_APPROVAL_CHECKS)(
    'returns the approval checks of %s from its approval file',
    (stage) => {
      expect(stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)?.approvalChecks).toContain(
        '## Approval checks',
      )
    },
  )

  it('returns no approval checks for delivery-planning', () => {
    expect(
      stageInstructionsOf('delivery-planning', STAGE_INSTRUCTIONS_DIRECTORY)?.approvalChecks,
    ).toBeUndefined()
  })

  it('throws an error about problem-definition.md when that file does not exist', () => {
    expect(() => stageInstructionsOf('problem-definition', tmpdir())).toThrow(
      /problem-definition\.md/u,
    )
  })

  it('throws an error about prd-approval.md when that file does not exist', () => {
    const directory = instructionsDirectoryHolding({ 'prd-drafting.md': '# prd-drafting\n' })

    expect(() => stageInstructionsOf('prd', directory)).toThrow(/prd-approval\.md/u)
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
