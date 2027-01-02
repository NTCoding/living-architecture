import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'

function describeThreadLine(thread: CommentThreadSnapshot): string {
  const lastMessage = thread.messages.at(-1)
  const lastWords =
    lastMessage === undefined ? 'no messages' : `${lastMessage.author}: ${lastMessage.body}`
  return [
    `${thread.id} · ${thread.docType} · ${thread.status} · ${thread.anchorState}`,
    `§ ${thread.anchor.headingPath} · "${thread.anchor.quote}"`,
    lastWords,
  ].join('\n  ')
}

/** @riviere-role cli-output-formatter */
export function formatThreadLines(threads: readonly CommentThreadSnapshot[]): string {
  if (threads.length === 0) {
    return 'No comment threads found.'
  }
  return threads.map(describeThreadLine).join('\n')
}

/** @riviere-role cli-output-formatter */
export function formatRepliedThreadLine(thread: CommentThreadSnapshot): string {
  return `Replied to ${thread.id} in ${thread.epicSlug}. The thread now has ${String(thread.messages.length)} messages.`
}
