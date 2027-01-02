import {
  computeEpicRecordRevision,
  EpicNotFoundError,
  type StoredEpicRecord,
} from '@software-factory/planning-use-cases'
import type { SeededEpic } from '../agent-connect-fixtures'

/** Changes the epic as the page does while the agent is writing. */
export async function changeEpic(
  { slug, storage }: SeededEpic,
  changedRecordOf: (record: StoredEpicRecord) => StoredEpicRecord,
): Promise<void> {
  const record = await storage.getEpicRecord(slug)
  if (record === null) {
    throw new EpicNotFoundError(slug)
  }
  await storage.saveEpicRecord(changedRecordOf(record), {
    kind: 'update-existing',
    expectedEpicRevision: computeEpicRecordRevision(record),
    expectedDocumentRevisions: new Map(),
  })
}
