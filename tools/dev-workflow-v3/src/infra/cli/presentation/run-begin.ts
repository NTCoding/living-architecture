import type { TextOutput } from './text-output'

/**
 * The first line of every command that lets a run work. A program that started the command reads
 * it to know that the command was accepted. The process and the time tell it apart from the line
 * of an earlier command for the same run.
 *
 * @riviere-role cli-output-formatter
 */
export function formatRunBegin(
  runId: string,
  begin: 'start' | 'resume' | 'restart',
  worker: { readonly processId: number; readonly now: Date },
): TextOutput {
  return {
    text: `${sentenceFor(runId, begin)} The process ${String(worker.processId)} works on it from ${worker.now.toISOString()}.`,
    exitCode: 0,
  }
}

function sentenceFor(runId: string, begin: 'start' | 'resume' | 'restart'): string {
  switch (begin) {
    case 'start':
      return `The run ${runId} has started.`
    case 'resume':
      return `The run ${runId} continues.`
    case 'restart':
      return `The run ${runId} continues after its process stopped.`
  }
}
