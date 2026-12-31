import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { artefactLines, planningPathLines } from './planning-prompt-lines'
import type { IssueBriefing } from './stage-writing'

/**
 * The line that says which deliverable an issue is for. The factory looks for it before it opens an
 * issue, so an answer handed in twice opens one issue.
 * @riviere-role main
 */
export function milestoneLineOf(briefing: IssueBriefing): string {
  return `**Milestone:** ${briefing.planTitle} — ${briefing.deliverable.milestoneCode} (${briefing.deliverable.code})`
}

/**
 * What the agent writes one deliverable's issue from: the rules for an issue, every approved document
 * whole, and the deliverable.
 * @riviere-role main
 */
export function issuePrompt(briefing: IssueBriefing): string {
  return [
    'You are the planning agent for one epic, and the epic has reached task-creation.',
    '',
    'The epic, as the person wrote it:',
    `Title: ${briefing.epicTitle}`,
    '',
    `Write the GitHub issue for deliverable ${briefing.deliverable.code} and for no other deliverable.`,
    '',
    ...planningPathLines(briefing.paths),
    'The approved documents, whole:',
    '',
    ...briefing.approvedArtefacts.flatMap(artefactLines),
    'The rules for the issue:',
    '',
    briefing.rules.trim(),
    '',
    `The deliverable this issue is for, as the delivery plan has it under ${briefing.deliverable.milestoneCode}:`,
    '',
    briefing.deliverable.markdown,
    '',
    ...commentLines(briefing.comments),
    'Answer with the issue as markdown, with no code fence around it and no sentence before or after it:',
    '',
    '# <the title of the issue>',
    '',
    milestoneLineOf(briefing),
    '',
    '<the rest of the issue, as the rules say>',
    '',
    'If a blocking rule applies, answer with this instead, and the person reads it as your comment on the delivery plan:',
    '',
    'BLOCK',
    '- <what has to be decided or written before this issue can be>',
  ].join('\n')
}

function commentLines(threads: readonly CommentThreadSnapshot[]): readonly string[] {
  if (threads.length === 0) {
    return []
  }
  return [
    'What you and the person already wrote about this deliverable:',
    '',
    ...threads
      .flatMap((thread) => thread.messages)
      .map((message) => `- ${message.author}: ${message.body}`),
    '',
  ]
}
