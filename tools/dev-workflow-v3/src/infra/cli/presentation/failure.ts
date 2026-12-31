import type { TextOutput } from './text-output'

/**
 * Explains why a command failed. The reason is one line, so a program that started the command
 * can show it.
 *
 * @riviere-role cli-output-formatter
 */
export function formatFailure(reason: string, nextStep: string | null): TextOutput {
  const lines = reason.split('\n').map((line) => line.trim())
  return {
    text: nextStep,
    exitCode: 1,
    error: lines.filter((line) => line !== '').join(' '),
  }
}
