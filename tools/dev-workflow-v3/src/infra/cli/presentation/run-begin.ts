import type { TextOutput } from './text-output'

/**
 * The first line of every command that lets a run work. A program that started the command reads
 * it to know that the command was accepted.
 *
 * @riviere-role cli-output-formatter
 */
export function formatRunBegin(runId: string, begin: 'start' | 'resume'): TextOutput {
  switch (begin) {
    case 'start':
      return { text: `The run ${runId} has started.`, exitCode: 0 }
    case 'resume':
      return { text: `The run ${runId} continues.`, exitCode: 0 }
  }
}
