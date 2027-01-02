import type {
  AgentConversation,
  ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import { createMemoryStorage } from '../../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../../runtime/local-factory-client'

const RUN: ExecutionRunSummary = {
  runId: 'issue-511',
  issueNumber: 511,
  title: 'Store the file hashes',
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  conversations: [],
  reviewFindings: [],
  settings: { model: 'demo/model', observerModel: 'demo/observer', thinking: 'high' },
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const CONVERSATION: AgentConversation = {
  kind: 'problem',
  title: '3 old files have no stage',
  raisedBy: 'implementer',
  context: 'The ticket asks for the **stage**.',
  request: 'Can I delete these files?',
  needs: 'I need a yes, or the files that I have to keep.',
  messages: [],
  resolved: false,
  number: 1,
}

export function runWith(run: Partial<ExecutionRunSummary>): ExecutionRunSummary {
  return { ...RUN, ...run }
}

export function conversationWith(conversation: Partial<AgentConversation>): AgentConversation {
  return { ...CONVERSATION, ...conversation }
}

export function clientWithRun(run: Partial<ExecutionRunSummary>): LocalFactoryClient {
  return new LocalFactoryClient({
    storage: createMemoryStorage(),
    telemetrySeed: {
      runs: [runWith(run)],
      spansByRun: {},
      toolCallsByRun: {},
      transcriptsByRun: {},
    },
  })
}
