import { createInterface } from 'node:readline/promises'

type Terminal = {
  readonly input: NodeJS.ReadableStream
  readonly output: NodeJS.WritableStream
}

/**
 * Asks one question and returns the line that somebody typed. Returns null when they close the
 * input with Ctrl+D instead.
 *
 * @riviere-role external-client-service
 */
export async function askInTerminal(prompt: string, terminal: Terminal): Promise<string | null> {
  const reader = createInterface({ input: terminal.input, output: terminal.output })
  const closed = new Promise<null>((resolve) => {
    reader.once('close', () => resolve(null))
  })
  try {
    return await Promise.race([reader.question(prompt), closed])
  } finally {
    reader.close()
  }
}
