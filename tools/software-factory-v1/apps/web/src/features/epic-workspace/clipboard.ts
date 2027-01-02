/** @riviere-role ui-component */
export async function copyDraftToClipboard(markdown: string): Promise<void> {
  try {
    await globalThis.navigator.clipboard.writeText(markdown)
  } catch {
    return
  }
}
