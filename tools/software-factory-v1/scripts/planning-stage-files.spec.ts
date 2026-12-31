import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { DeliveryPlan } from '@software-factory/planning-domain-model'
import type { PlanningStage } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { acceptedIssue } from './issue-acceptance'
import { STAGE_INSTRUCTIONS_DIRECTORY, stageRulesOf } from './stage-instructions'

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, '../../..')
const FACTORY_ROOT = path.resolve(import.meta.dirname, '..')
const STAGES_WITH_A_DOCUMENT: readonly PlanningStage[] = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery-planning',
]
const CODE_FENCE = /^`{3,}/u
const SECTION_HEADING = /^## /u
const REPOSITORY_PATH =
  /`((?:\.riviere|\.claude|apps|docs|packages|project-memory|tools)\/[\w./-]+)`/gu

function markdownFilesIn(directory: string): readonly string[] {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.md'))
    .map((file) => path.join(directory, file))
}

const PLANNING_FILES = markdownFilesIn(STAGE_INSTRUCTIONS_DIRECTORY)
const AGENT_FILES = ['planning-stages', 'skills', 'commands', 'agents'].flatMap((folder) =>
  markdownFilesIn(path.join(FACTORY_ROOT, folder)),
)

interface ReadLines {
  readonly fence: string | undefined
  readonly lines: readonly string[]
}

/** The lines outside code blocks. A block ends at a fence as long as the one it starts with. */
function linesOutsideCode(markdown: string): readonly string[] {
  return markdown.split('\n').reduce<ReadLines>(
    ({ fence, lines }, line) => {
      const lineFence = CODE_FENCE.exec(line)?.[0]
      if (fence === undefined) {
        return lineFence === undefined
          ? { fence, lines: [...lines, line] }
          : { fence: lineFence, lines }
      }
      return { fence: line === fence ? undefined : fence, lines }
    },
    { fence: undefined, lines: [] },
  ).lines
}

function sectionHeadingsOf(stage: PlanningStage): readonly string[] {
  return linesOutsideCode(String(stageRulesOf(stage, STAGE_INSTRUCTIONS_DIRECTORY))).filter(
    (line) => SECTION_HEADING.test(line),
  )
}

function missingPathsIn(file: string): readonly string[] {
  return linesOutsideCode(readFileSync(file, 'utf8'))
    .flatMap((line) => [...line.matchAll(REPOSITORY_PATH)])
    .map((match) => String(match[1]))
    .filter((repositoryPath) => !existsSync(path.join(REPOSITORY_ROOT, repositoryPath)))
}

describe('the stage files', () => {
  it.each(STAGES_WITH_A_DOCUMENT)('%s has the sections that the prompts refer to', (stage) => {
    expect(sectionHeadingsOf(stage)).toStrictEqual([
      '## What the stage decides',
      '## Rules',
      '## Guidelines',
      '## What the questions must find out',
      '## The document',
      '## Check your draft',
    ])
  })

  it.each([
    '**Status:**',
    'ADVANCE',
    'RETURN:',
    'COMPLETE:',
    '<planningId>',
    'planning command',
    'runtime context',
  ])('never mention %s, because only the old planning command understood it', (leftover) => {
    const files = PLANNING_FILES.filter((file) => readFileSync(file, 'utf8').includes(leftover))

    expect(files).toStrictEqual([])
  })
})

/** The first block of a planning file that starts with four backticks and the word markdown. */
function firstTemplateIn(file: string): string {
  const markdown = readFileSync(path.join(STAGE_INSTRUCTIONS_DIRECTORY, file), 'utf8')
  return String(markdown.split('````markdown\n')[1]?.split('\n````')[0])
}

describe('the templates of the planning files', () => {
  it('show a delivery plan whose deliverables the factory can read', () => {
    const plan = DeliveryPlan.fromMarkdown(firstTemplateIn('delivery-planning.md'))

    expect(
      plan.milestones().map(({ code, deliverables }) => ({
        code,
        deliverables: deliverables.map((deliverable) => deliverable.code),
      })),
    ).toStrictEqual([
      { code: 'M1', deliverables: ['D1.1', 'D1.2'] },
      { code: 'M2', deliverables: [] },
    ])
    expect(plan.milestones()[0]?.deliverables[0]?.acceptanceCriteria).toHaveLength(1)
  })

  it('show a GitHub issue that the factory accepts', () => {
    const issue = acceptedIssue({
      deliverableCode: 'D1.1',
      milestoneLine: '**Milestone:** <copied exactly from the end of the prompt>',
      answer: firstTemplateIn('task-creation.md'),
    })

    expect(issue.title).toBe('<the title>')
  })
})

describe('the files the connected agent reads', () => {
  it.each(AGENT_FILES.map((file) => path.relative(FACTORY_ROOT, file)))(
    '%s only refers to files that exist in the repository',
    (file) => {
      expect(missingPathsIn(path.join(FACTORY_ROOT, file))).toStrictEqual([])
    },
  )
})
