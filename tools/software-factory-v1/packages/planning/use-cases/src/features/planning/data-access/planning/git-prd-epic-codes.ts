import type { EpicSnapshot } from '@software-factory/planning-published-language'
import type { StoredEpicRecord } from './planning-storage-client'

/**
 * @riviere-role data-access-model
 * An epic as its files describe it. An old plan has no code in its files.
 */
export interface EpicRecordInFiles extends Omit<StoredEpicRecord, 'epic'> {
  readonly epic: Omit<EpicSnapshot, 'code'>
  readonly codeInFiles: string | undefined
}

function firstFreeEpicCode(takenCodes: ReadonlySet<string>, position = 1): string {
  const code = `EP-${String(position)}`
  return takenCodes.has(code) ? firstFreeEpicCode(takenCodes, position + 1) : code
}

/**
 * @riviere-role data-access-storage
 * Gives every epic that has no code in its files the first code that no other epic has. A new epic
 * gets a code after all of these, so the code of an old plan stays the same when an epic is added.
 */
export function withEpicCodes(
  recordsInFiles: readonly EpicRecordInFiles[],
): readonly StoredEpicRecord[] {
  const takenCodes = new Set(recordsInFiles.flatMap(({ codeInFiles }) => codeInFiles ?? []))
  return recordsInFiles.map(({ codeInFiles, epic, ...rest }) => {
    const code = codeInFiles ?? firstFreeEpicCode(takenCodes)
    takenCodes.add(code)
    return { ...rest, epic: { ...epic, code } }
  })
}
