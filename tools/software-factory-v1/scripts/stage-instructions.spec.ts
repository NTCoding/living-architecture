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

  it('hands the model no status line of the maintainer workflow to copy into its draft', () => {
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

    const instructions = stageInstructionsOf('problem-definition', directory)

    expect(instructions?.objectives).not.toContain('**Status:**')
    expect(instructions?.objectives).toContain('# Problem Definition: <title>')
    expect(instructions?.objectives).toContain('1. `problem-definition.md` exists')
  })

  it('tells the model in the objectives that the page owns the status, not the document', () => {
    const directory = instructionsDirectoryHolding({
      'problem-definition.md': '# problem-definition',
    })

    expect(stageInstructionsOf('problem-definition', directory)?.objectives).toContain(
      'The page that shows this document owns its status: the person approves it there, and nothing you write changes it.',
    )
  })

  it('hands the model no status line from the approval checks either', () => {
    const directory = instructionsDirectoryHolding({
      'prd-drafting.md': '# prd-drafting',
      'prd-approval.md': '# prd-approval\n\n**Status:** Approved\n',
    })

    expect(stageInstructionsOf('prd', directory)?.approvalChecks).toBe('# prd-approval\n\n')
  })

  it.each(STAGES_THAT_ASK)('hands %s no status line from the objectives it keeps', (stage) => {
    expect(stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)?.objectives).not.toContain(
      '**Status:**',
    )
  })

  it.each(STAGES_WITH_APPROVAL_CHECKS)(
    'hands %s no status line from the approval checks it keeps',
    (stage) => {
      expect(
        stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)?.approvalChecks,
      ).not.toContain('**Status:**')
    },
  )

  it.each(STAGES_THAT_ASK)('reads objectives for %s from the stage files it keeps', (stage) => {
    expect(stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)?.objectives).toMatch(/^# /u)
  })

  it.each(STAGES_THAT_ASK_NOTHING)('asks nothing, so it holds no objectives for %s', (stage) => {
    expect(stageInstructionsOf(stage, STAGE_INSTRUCTIONS_DIRECTORY)).toBeUndefined()
  })

  it('reads the approval checks of every stage that has a separate approval file', () => {
    expect(stageInstructionsOf('prd', STAGE_INSTRUCTIONS_DIRECTORY)?.approvalChecks).toContain(
      '## Approval checks',
    )
    expect(
      stageInstructionsOf('architecture', STAGE_INSTRUCTIONS_DIRECTORY)?.approvalChecks,
    ).toContain('## Approval checks')
  })

  it('has no approval checks for a stage whose instruction file already ends in an approval', () => {
    expect(
      stageInstructionsOf('delivery-planning', STAGE_INSTRUCTIONS_DIRECTORY)?.approvalChecks,
    ).toBeUndefined()
  })

  it('fails when the objectives file it was told to read is not there', () => {
    expect(() => stageInstructionsOf('problem-definition', tmpdir())).toThrow(
      /problem-definition\.md/u,
    )
  })

  it('fails when the approval file it was told to read is not there', () => {
    const directory = instructionsDirectoryHolding({ 'prd-drafting.md': '# prd-drafting\n' })

    expect(() => stageInstructionsOf('prd', directory)).toThrow(/prd-approval\.md/u)
  })
})

describe('stageHasStageFile', () => {
  it.each(STAGES_THAT_ASK)('says the workflow writes %s a stage file', (stage) => {
    expect(stageHasStageFile(stage)).toBe(true)
  })

  it.each(STAGES_THAT_ASK_NOTHING)('says the workflow writes %s no stage file', (stage) => {
    expect(stageHasStageFile(stage)).toBe(false)
  })
})
