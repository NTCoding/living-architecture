import { computeEpicRecordRevision } from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import type {
  CommentThreadSnapshot,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'

const THREADS = 25
const MESSAGES_OF_LONGEST_THREAD = 12
const LONG_MESSAGE = 'This message is long enough to need more than four lines. '.repeat(40).trim()
const WORD_WITHOUT_SPACES = '0123456789'.repeat(20)

class EpicWithoutPrdError extends Error {
  constructor(epicSlug: string) {
    super(`The sandbox has no PRD of ${epicSlug}.`)
    this.name = 'EpicWithoutPrdError'
  }
}

/** Every line of the document that a comment can belong to, with the heading that it is under. */
function passagesOf(markdown: string): readonly TextPassageAnchor[] {
  const lines = markdown.split('\n')
  return lines.flatMap((line, position) => {
    const quote = line.replace(/^(?:- |#+ )/u, '')
    const heading = lines
      .slice(0, position + 1)
      .findLast((earlier) => earlier.startsWith('#'))
      ?.replace(/^#+ /u, '')
    return quote === '' || heading === undefined
      ? []
      : [{ quote, prefix: '', suffix: '', headingPath: heading }]
  })
}

function bodyOf(threadId: string, message: number): string {
  if (threadId === 'T-04' && message === 2) {
    return LONG_MESSAGE
  }
  return threadId === 'T-07' && message === 3
    ? `The hash is ${WORD_WITHOUT_SPACES}.`
    : `Message ${String(message)} of ${threadId}.`
}

function threadOf(
  epicSlug: string,
  anchor: TextPassageAnchor,
  position: number,
): CommentThreadSnapshot {
  const number = position + 1
  const id = `T-${String(number).padStart(2, '0')}`
  const createdAt = '2026-11-28T09:00:00.000Z'
  return {
    id,
    epicSlug,
    docType: 'prd',
    anchor,
    anchorState: 'attached',
    status: number % 3 === 0 ? 'resolved' : 'open',
    messages: Array.from({ length: (position % MESSAGES_OF_LONGEST_THREAD) + 1 }, (_, index) => ({
      id: `${id.toLowerCase()}-m${String(index + 1).padStart(2, '0')}`,
      author: index % 2 === 0 ? 'human' : 'agent',
      body: bodyOf(id, index + 1),
      createdAt,
    })),
    createdAt,
    updatedAt: createdAt,
  }
}

async function fillTheCommentMargin(artifactsDirectory: string, epicSlug: string): Promise<void> {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const record = await storage.getEpicRecord(epicSlug)
  const prd = record?.documents.find((document) => document.docType === 'prd')
  if (record === null || prd === undefined) {
    throw new EpicWithoutPrdError(epicSlug)
  }
  await storage.saveEpicRecord(
    {
      ...record,
      threads: passagesOf(prd.markdown)
        .slice(0, THREADS)
        .map((anchor, position) => threadOf(epicSlug, anchor, position)),
    },
    {
      kind: 'update-existing',
      expectedEpicRevision: computeEpicRecordRevision(record),
      expectedDocumentRevisions: new Map(),
    },
  )
}

void fillTheCommentMargin(String(process.argv[2]), String(process.argv[3]))
