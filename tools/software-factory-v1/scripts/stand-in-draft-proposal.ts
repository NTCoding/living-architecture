import { proposalForDraft } from './draft-proposal'
import type { StageWorkPending, StageWorkCommands, WrittenStageDraft } from './stage-work'

/**
 * Writes the comment of the scripted agent beside its own draft, when it has one. An agent that
 * somebody connects writes its own comments, so only the scripted agent does this.
 * @riviere-role main
 */
export async function standInProposalOfDraft(input: {
  readonly pending: StageWorkPending
  readonly commands: StageWorkCommands
  readonly draft: WrittenStageDraft
}): Promise<string> {
  const { epicSlug, docType } = input.pending.working
  const proposal = proposalForDraft({
    questions: input.pending.questions,
    markdown: input.draft.markdown,
  })
  if (proposal === undefined) {
    return input.draft.line
  }
  const { thread } = await input.commands.createCommentThread.execute({
    epicSlug,
    docType,
    author: 'agent',
    anchor: {
      quote: proposal.quote,
      prefix: '',
      suffix: '',
      headingPath: proposal.heading,
    },
    body: proposal.body,
    nowIso: input.commands.nowIso,
  })
  await input.commands.recordAgentEdit.execute({
    epicSlug,
    docType,
    kind: 'proposed',
    summary: `Suggested in ${thread.id} to split “${proposal.quote}” into two sentences.`,
    threadId: thread.id,
    nowIso: input.commands.nowIso,
  })
  return `${input.draft.line} and commented on a long sentence`
}
