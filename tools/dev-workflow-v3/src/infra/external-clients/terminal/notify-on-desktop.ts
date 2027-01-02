/**
 * Shows a notification with a sound on macOS. Another system has no `osascript`, so it shows
 * nothing there.
 *
 * @riviere-role external-client-service
 */
export async function notifyOnDesktop(
  notification: { readonly title: string; readonly text: string },
  runCommand: (request: {
    readonly command: string
    readonly arguments: readonly string[]
    readonly workingDirectory: string
  }) => Promise<unknown>,
): Promise<void> {
  await runCommand({
    command: 'osascript',
    arguments: [
      '-e',
      `display notification ${JSON.stringify(notification.text)} with title ${JSON.stringify(notification.title)} sound name "Glass"`,
    ],
    workingDirectory: '.',
  })
}
