import { proposalForDraft } from './draft-proposal'
import type { StageWorkPending, StageWorkCommands, WrittenStageDraft } from './stage-work'

/**
 * The one comment the stand-in had to make about the draft it wrote itself: a passage it can say in
 * two shorter sentences gets a comment on the margin and an agent edit that names it, so the person
 * can take either wording. Only the stand-in proposes a wording, because only the stand-in is
 * imitating an agent reading back prose it wrote; a draft handed in through the bridge is written as
 * the agent wrote it, and nothing is said about it.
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
    summary: `Proposed two other wordings for “${proposal.quote}” in comment ${thread.id}.`,
    threadId: thread.id,
    nowIso: input.commands.nowIso,
  })
  return `${input.draft.line} and proposed a wording`
}
