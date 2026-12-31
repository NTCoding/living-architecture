import { DirectorInbox } from '@software-factory/inbox-domain-model'
import type { InboxSnapshot } from '@software-factory/inbox-published-language'
import type { AttentionFeedLoader } from '../data-access/inbox/attention-feed-loader'

/** @riviere-role query-model-use-case-input */
export interface GetInboxInput {
  readonly includeRead?: boolean
}

/** @riviere-role query-model */
export interface InboxQueryModel {
  readonly inbox: InboxSnapshot
}

/** @riviere-role query-model-use-case */
export class GetInbox {
  constructor(private readonly feedLoader: AttentionFeedLoader) {}

  async execute(input: GetInboxInput): Promise<InboxQueryModel> {
    const inbox = DirectorInbox.fromSignals(await this.feedLoader.load())
    return {
      inbox: (input.includeRead === false ? inbox.withoutReadItems() : inbox).toSnapshot(),
    }
  }
}
