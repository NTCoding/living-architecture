import { REHEARSAL_PORTS } from './rehearse-addresses'
import {
  FEATURES,
  REHEARSAL_ROW_IDS,
  type RehearsalRow,
  type RehearsalRowId,
} from './rehearse-tally'

/**
 * A row that failed before it was repaired, and the commit that repaired it. It is part of the tally
 * because a rehearsal that reports only the state it found cannot say what it changed.
 * @riviere-role cli-output-formatter
 */
export interface RehearsalRepair {
  readonly id: RehearsalRowId
  readonly failed: string
  readonly commit: string
}

/** @riviere-role cli-output-formatter */
export const REPAIRS: readonly RehearsalRepair[] = [
  {
    id: 'A8',
    failed:
      'a run handed an --artifacts-dir that was not there started anyway: it built the app, launched the BFF on 4904 and served an empty board for four minutes while the watcher printed ENOENT',
    commit: 'e6f81f3c2 fix(software-factory): a run pointed at no planning directory refuses first',
  },
  {
    id: 'A3',
    failed:
      'SIGINT ended the run, but the exit handler stopped the BFF a second time, and the second stop threw `kill ESRCH` as an uncaught exception over the top of a deliberate stop',
    commit: '333019bf6 fix(software-factory): stopping a run whose process has gone is not a crash',
  },
]

/**
 * The required rows that were never driven, said as the failure they are rather than as a silence.
 * @riviere-role cli-output-formatter
 */
const UNDRIVEN_EVIDENCE = 'not driven by this rehearsal'

/** @riviere-role cli-output-formatter */
export interface RehearsalTally {
  readonly rows: readonly RehearsalRow[]
  readonly failures: readonly RehearsalRow[]
  readonly passed: number
}

/** @riviere-role cli-output-formatter */
export interface RehearsalReportFiles {
  readonly markdown: string
  readonly json: string
}

/**
 * The rows of one rehearsal in the order the tally lists them, with every required row that was never
 * driven added as a failure. A row that is missing is the one outcome a reader must never have to
 * infer, so it is written down.
 * @riviere-role cli-output-formatter
 */
export function tallyOf(recorded: readonly RehearsalRow[]): RehearsalTally {
  const rows = REHEARSAL_ROW_IDS.flatMap((id) => rowsOfId(recorded, id))
  const failures = rows.filter((row) => row.state !== 'pass')
  return { rows, failures, passed: rows.length - failures.length }
}

/**
 * The code the command exits with: zero only when every row passed.
 * @riviere-role cli-output-formatter
 */
export function exitCodeOf(tally: RehearsalTally): 0 | 1 {
  return tally.failures.length === 0 ? 0 : 1
}

/**
 * The one line a reader looks for first.
 * @riviere-role cli-output-formatter
 */
export function tallyLineOf(tally: RehearsalTally): string {
  return `${String(tally.passed)} of ${String(tally.rows.length)} rows pass`
}

/**
 * The two files a rehearsal leaves in its report directory: one a person reads, one a tool reads.
 * They say the same things about the same rows.
 * @riviere-role cli-output-formatter
 */
export function reportFilesOf(
  tally: RehearsalTally,
  copyDirectory: string,
  runAt: Date,
): RehearsalReportFiles {
  const reportedAt = runAt.toISOString()
  const repairedByOf = (id: RehearsalRowId): string | undefined =>
    REPAIRS.find((repair) => repair.id === id)?.commit
  return {
    markdown: [
      '# Every feature, driven once — the results',
      '',
      'One line per row: `<row id> | <pass or fail> | <the evidence, in one sentence>`.',
      '',
      `Run at ${reportedAt} against ${copyDirectory} (release bundle on ${String(REHEARSAL_PORTS.main)}, the gh recorder first on PATH).`,
      '',
      '```text',
      ...tally.rows.map((row) => `${row.id} | ${row.state} | ${row.evidence}`),
      '```',
      '',
      '## What each row is',
      '',
      '```text',
      ...tally.rows.map((row) => `${row.id} | ${row.feature}`),
      '```',
      '',
      '## Rows that failed first, and the commit that repaired each',
      '',
      '```text',
      ...REPAIRS.map(
        (repair) => `${repair.id} | failed | ${repair.failed} | repaired by ${repair.commit}`,
      ),
      '```',
      '',
    ].join('\n'),
    json: `${JSON.stringify(
      {
        runAt: reportedAt,
        repository: copyDirectory,
        rows: tally.rows.map((row) => ({
          id: row.id,
          feature: row.feature,
          state: row.state,
          evidence: row.evidence,
          repairedBy: repairedByOf(row.id),
        })),
        repaired: REPAIRS,
      },
      null,
      2,
    )}\n`,
  }
}

function rowsOfId(recorded: readonly RehearsalRow[], id: RehearsalRowId): readonly RehearsalRow[] {
  const driven = recorded.find((row) => row.id === id)
  if (driven !== undefined) {
    return [driven]
  }
  return [{ id, feature: FEATURES[id], state: 'fail', evidence: UNDRIVEN_EVIDENCE }]
}
