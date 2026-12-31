import type {
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import type { EpicWorkspaceQueryModel } from '@software-factory/planning-use-cases'
import { agentMessage, commentThreadOf, EPIC_SLUG, personMessage } from '../agent-connect-fixtures'
import { pendingCommentWorkOf, type CommentWorkPending } from '../comment-work'

export const STAGE = 'problem-definition'
export const COMMENT_RAISED: AgentRequestSnapshot = { job: 'comment-raised', stage: STAGE }
export const AGENT_NOTIFIED: AgentRequestSnapshot = { job: 'agent-notified', stage: STAGE }

export const PERSON_WROTE = personMessage(
  'm-1',
  'It is the agent that waits, not the maintainer.',
  '2026-12-05T09:10:00.000Z',
)
export const AGENT_WROTE = agentMessage(
  'm-2',
  'Then the sentence names the agent.',
  '2026-12-05T09:12:00.000Z',
)
export const SECOND_PERSON_WROTE = personMessage(
  'm-3',
  'It still reads wrong.',
  '2026-12-05T09:14:00.000Z',
)

const PROBLEM_DEFINITION = '# Problem\n\nMaintainers wait for a stage, and the agent writes it.\n'

class NoCommentWork extends Error {
  constructor() {
    super('The epic waits on the agent for a comment, and no comment work was read from it.')
    this.name = 'NoCommentWork'
  }
}

function draftOf(docType: PlanningDocumentType, markdown: string): PlanningDocumentSnapshot {
  return {
    epicSlug: EPIC_SLUG,
    docType,
    title: docType,
    markdown,
    revision: 'rev-1',
    status: 'draft',
    updatedAt: '2026-12-05T09:00:00.000Z',
  }
}

interface WorkspaceSeed {
  readonly agentRequests: readonly AgentRequestSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
}

export function workspaceOf(seed: WorkspaceSeed): EpicWorkspaceQueryModel {
  return {
    epic: {
      slug: EPIC_SLUG,
      code: 'EP-1',
      title: 'Agent Connect Check',
      summary: 'Prove the bridge carries one stage of one epic to the agent and back.',
      stage: STAGE,
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-12-05T09:00:00.000Z',
    },
    stageRail: [],
    documents: [
      draftOf('problem-definition', PROBLEM_DEFINITION),
      draftOf('solution-exploration', '# Solution\n'),
    ],
    threads: seed.threads,
    agentEdits: [],
    questions: [],
    agentRequests: seed.agentRequests,
  }
}

export function openThread(id: string): CommentThreadSnapshot {
  return commentThreadOf({ id, messages: [PERSON_WROTE] })
}

export function resolvedThread(id: string): CommentThreadSnapshot {
  return commentThreadOf({ id, messages: [PERSON_WROTE], status: 'resolved' })
}

export function pendingWith(
  threads: readonly CommentThreadSnapshot[],
  agentRequests: readonly AgentRequestSnapshot[] = [COMMENT_RAISED],
): CommentWorkPending {
  const pending = pendingCommentWorkOf({
    epicSlug: EPIC_SLUG,
    workspace: workspaceOf({ agentRequests, threads }),
  })
  if (pending === undefined) {
    throw new NoCommentWork()
  }
  return pending
}
