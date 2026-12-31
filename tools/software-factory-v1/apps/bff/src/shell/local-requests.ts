import type { Context, Next } from 'hono'
import { errorResponse } from '../infra/http/http-responses'

const LOOPBACK_NAMES = ['localhost', '127.0.0.1', '[::1]']

/**
 * Lets only pages of this computer use the factory. Another website that is open in the same
 * browser could otherwise change plans or start a run.
 *
 * @riviere-role main
 */
export async function refuseOtherSites(
  context: Context,
  next: Next,
): Promise<Response | undefined> {
  const origin = context.req.header('origin')
  const addresses = [context.req.url, ...(origin === undefined ? [] : [origin])]
  if (!addresses.every((address) => isLoopback(address))) {
    return errorResponse(
      context,
      403,
      'other-site',
      'Only a page on this computer can use the factory.',
    )
  }
  await next()
  return undefined
}

function isLoopback(address: string): boolean {
  return URL.canParse(address) && LOOPBACK_NAMES.includes(new URL(address).hostname)
}
