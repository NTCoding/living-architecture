import { THREAD_STATUSES, type ThreadStatus } from '@software-factory/planning-published-language'

interface ThreadStatusOption {
  readonly status?: string
}

type ThreadStatusOptionResult =
  | { readonly success: true; readonly status: ThreadStatus | undefined }
  | { readonly success: false; readonly message: string }

/** @riviere-role entrypoint-cli-input-parser */
export function parseThreadStatusOption(option: ThreadStatusOption): ThreadStatusOptionResult {
  if (option.status === undefined) {
    return { success: true, status: undefined }
  }
  const status = THREAD_STATUSES.find((candidate) => candidate === option.status)
  if (status === undefined) {
    return {
      success: false,
      message: `Unknown thread status '${option.status}'. Use ${THREAD_STATUSES.join(' or ')}.`,
    }
  }
  return { success: true, status }
}
