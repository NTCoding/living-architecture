import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { approvedDocumentLines, rulesLines } from './planning-prompt-lines'
import type { IssueBriefing } from './stage-writing'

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
    'The approved documents, whole:',
    '',
    ...approvedDocumentLines(briefing.approvedArtefacts, briefing.paths),
    ...rulesLines('The rules for the issue:', briefing.rules),
    `The deliverable this issue is for, as the delivery plan has it under ${briefing.deliverable.milestoneCode}:`,
    '',
    briefing.deliverable.markdown,
    '',
    ...commentLines(briefing.comments),
    'Answer with the issue as markdown, with no code fence around it and no sentence before or after it:',
    '',
    '# <the title of the issue>',
    '',
    '<the rest of the issue, as the rules say>',
    '',
    'The issue is opened as soon as you hand it in, on GitHub for a real epic and in a file for a sandbox. The person agreed to that when they approved the delivery plan. The factory adds the line with the milestone above your text.',
    '',
    'When the rules say that you have to block the issue, answer with this instead. The person reads it as your comment on the delivery plan:',
    '',
    'BLOCK',
    '- <what is missing or wrong, in which section of which document, and the stage to return to>',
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
