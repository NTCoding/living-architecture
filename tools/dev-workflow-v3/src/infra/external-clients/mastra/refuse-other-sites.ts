const LOOPBACK_NAMES = ['localhost', '127.0.0.1', '[::1]']

/** @riviere-role external-client-model */
export interface ServerRequest {
  readonly req: {
    readonly url: string
    readonly header: (name: string) => string | undefined
  }
}

/**
 * Lets only the pages of the Mastra server itself use the server. It doesn't ask for a password, so
 * another website that is open in the same browser could otherwise read the runs or start one.
 *
 * @riviere-role external-client-service
 */
export async function refuseOtherSites(
  context: ServerRequest,
  next: () => Promise<void>,
): Promise<Response | undefined> {
  const address = new URL(context.req.url)
  const origin = context.req.header('origin')
  if (!LOOPBACK_NAMES.includes(address.hostname) || (origin ?? address.origin) !== address.origin) {
    return new Response('Only the Mastra UI on this computer can use this server.', { status: 403 })
  }
  await next()
  return undefined
}
