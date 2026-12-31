import {
  parseAgentEditNoticeSnapshot,
  parseAgentRequest,
  parseCommentThreadSnapshot,
  parseEpicSnapshot,
  parsePlanningDocumentSnapshot,
  parsePlanningStageQuestions,
  parsePlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { z } from 'zod'
import type { FactoryEpicWorkspaceData } from './factory-client'
import { FactoryHttpError, unwrap } from './factory-http-error'

const epicWorkspaceSchema = z.object({
  epic: z.unknown(),
  stageRail: z.array(z.unknown()),
  documents: z.array(z.unknown()),
  threads: z.array(z.unknown()),
  agentEdits: z.array(z.unknown()),
  questions: z.array(z.unknown()),
  agentRequests: z.array(z.unknown()).optional(),
})

/** @riviere-role ui-client */
export function parseEpicWorkspaceResponse(raw: unknown): FactoryEpicWorkspaceData {
  const parsed = epicWorkspaceSchema.safeParse(raw)
  if (!parsed.success) {
    throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
  }
  return {
    epic: unwrap(parseEpicSnapshot(parsed.data.epic), 'epic'),
    stageRail: parsed.data.stageRail.map((row) =>
      unwrap(parsePlanningStageRailRow(row), 'planning stage rail row'),
    ),
    documents: parsed.data.documents.map((document) =>
      unwrap(parsePlanningDocumentSnapshot(document), 'planning document'),
    ),
    threads: parsed.data.threads.map((thread) =>
      unwrap(parseCommentThreadSnapshot(thread), 'comment thread'),
    ),
    agentEdits: parsed.data.agentEdits.map((notice) =>
      unwrap(parseAgentEditNoticeSnapshot(notice), 'agent edit notice'),
    ),
    questions: parsed.data.questions.map((questions) =>
      unwrap(parsePlanningStageQuestions(questions), 'planning questions'),
    ),
    agentRequests: (parsed.data.agentRequests ?? []).map((request) =>
      unwrap(parseAgentRequest(request), 'agent request'),
    ),
  }
}
