interface ThreadsReplyOptions {
  readonly epic?: string
}

type ThreadsReplyOptionsResult =
  | { readonly success: true; readonly epicSlug: string }
  | { readonly success: false; readonly message: string }

/** @riviere-role entrypoint-cli-input-parser */
export function parseThreadsReplyOptions(options: ThreadsReplyOptions): ThreadsReplyOptionsResult {
  if (options.epic === undefined) {
    return { success: false, message: 'threads reply needs --epic <slug>.' }
  }
  return { success: true, epicSlug: options.epic }
}
