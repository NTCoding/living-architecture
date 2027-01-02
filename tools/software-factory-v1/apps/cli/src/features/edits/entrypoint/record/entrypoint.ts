import type { RecordAgentEdit } from '@software-factory/planning-use-cases'
import { Command } from 'commander'
import { FactoryPlanUsageError } from '../../../../infra/cli/presentation/factory-plan-errors'
import { formatRecordedEditLine } from '../../../../infra/cli/presentation/agent-edit-output'
import { parseEditRecordOptions } from './edit-record-options'

interface EditRecordOptions {
  readonly epic?: string
  readonly doc?: string
  readonly kind?: string
}

/** @riviere-role cli-entrypoint-dependencies */
export interface CreateEditRecordCommandEntrypointDependencies {
  readonly recordAgentEdit: RecordAgentEdit
  readonly formatRecordedEditLine: typeof formatRecordedEditLine
  readonly parseEditRecordOptions: typeof parseEditRecordOptions
}

/** @riviere-role cli-entrypoint */
export function createEditRecordCommand(
  dependencies: CreateEditRecordCommandEntrypointDependencies,
): Command {
  return new Command('record')
    .description('Record an applied or proposed agent edit against one planning document')
    .argument('<summary>', 'one line that says what the agent changed or proposes')
    .option('--epic <slug>', 'the epic that owns the document')
    .option(
      '--doc <docType>',
      'problem-definition, solution-exploration, prd, architecture, dogfooding, delivery',
    )
    .option('--kind <kind>', 'applied or proposed')
    .action(async (summary: string, options: EditRecordOptions) => {
      const recordOptions = dependencies.parseEditRecordOptions(options)
      if (!recordOptions.success) {
        throw new FactoryPlanUsageError(recordOptions.message)
      }
      const result = await dependencies.recordAgentEdit.execute({
        epicSlug: recordOptions.epicSlug,
        docType: recordOptions.docType,
        kind: recordOptions.kind,
        summary,
      })
      console.log(dependencies.formatRecordedEditLine(result.notice))
    })
}
