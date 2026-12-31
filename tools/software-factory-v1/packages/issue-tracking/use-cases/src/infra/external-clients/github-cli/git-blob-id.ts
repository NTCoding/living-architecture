/**
 * The id that git gives to the contents of a file, which GitHub lists beside every file.
 * @riviere-role external-client-service
 */
export async function gitBlobIdOf(contents: Uint8Array): Promise<string> {
  const header = new TextEncoder().encode(`blob ${String(contents.byteLength)}\0`)
  const hashed = new Uint8Array(header.byteLength + contents.byteLength)
  hashed.set(header)
  hashed.set(contents, header.byteLength)
  const digest = await crypto.subtle.digest('SHA-1', hashed)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
