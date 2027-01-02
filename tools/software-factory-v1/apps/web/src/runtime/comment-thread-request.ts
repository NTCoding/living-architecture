import type { TextPassageAnchor } from '@software-factory/planning-published-language'

/** @riviere-role ui-client */
export function anchorPayload(anchor: TextPassageAnchor): TextPassageAnchor {
  return {
    quote: anchor.quote,
    prefix: anchor.prefix,
    suffix: anchor.suffix,
    headingPath: anchor.headingPath,
  }
}

/** @riviere-role ui-client */
export function threadPath(epicSlug: string, threadId: string, action: string): string {
  return `/api/epics/${encodeURIComponent(epicSlug)}/threads/${encodeURIComponent(threadId)}/${action}`
}
