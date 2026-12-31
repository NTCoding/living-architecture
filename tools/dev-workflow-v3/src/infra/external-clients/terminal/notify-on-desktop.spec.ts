import { describe, expect, it, vi } from 'vitest'
import { notifyOnDesktop } from './notify-on-desktop'

describe('notifyOnDesktop', () => {
  it('asks macOS to show the text under the title', async () => {
    const runCommand = vi.fn(async () => undefined)

    await notifyOnDesktop({ title: 'Software factory', text: 'issue-600 waits.' }, runCommand)

    expect(runCommand).toHaveBeenCalledWith({
      command: 'osascript',
      arguments: [
        '-e',
        'display notification "issue-600 waits." with title "Software factory" sound name "Glass"',
      ],
      workingDirectory: '.',
    })
  })
})
