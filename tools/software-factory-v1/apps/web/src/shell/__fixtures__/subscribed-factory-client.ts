import type { FactoryClient, FactoryRuntimeReport } from '../../runtime/factory-client'

export function subscribedFactoryClient(
  inner: FactoryClient,
  subscribe: FactoryClient['subscribe'],
  overrides?: {
    readonly runtimeMode?: 'local' | 'bff'
    readonly runtimeReport?: FactoryRuntimeReport
  },
): FactoryClient {
  const runtimeReport = overrides?.runtimeReport
  return {
    runtimeMode: overrides?.runtimeMode ?? inner.runtimeMode,
    sourceLabel: inner.sourceLabel,
    getAllEpicsBoard: () => inner.getAllEpicsBoard(),
    getPlanningBoard: (g) => inner.getPlanningBoard(g),
    getExecutionBoard: (e) => inner.getExecutionBoard(e),
    listExecutionRuns: (e) => inner.listExecutionRuns(e),
    getShippedArchive: () => inner.getShippedArchive(),
    getInbox: () => inner.getInbox(),
    getEpicWorkspace: (s) => inner.getEpicWorkspace(s),
    readPlanningDocument: (s, d) => inner.readPlanningDocument(s, d),
    getMilestoneTickets: (i) => inner.getMilestoneTickets(i),
    getPlanOnGitHub: (s) => inner.getPlanOnGitHub(s),
    putPlanOnGitHub: (s) => inner.putPlanOnGitHub(s),
    getRunSpansAndTokens: (r) => inner.getRunSpansAndTokens(r),
    getRunToolCalls: (r) => inner.getRunToolCalls(r),
    getRunTranscripts: (r, a) => inner.getRunTranscripts(r, a),
    listModels: () => inner.listModels(),
    startRun: (r) => inner.startRun(r),
    replyToRun: (r) => inner.replyToRun(r),
    createEpic: (p) => inner.createEpic(p),
    writeDocument: (p) => inner.writeDocument(p),
    transitionEpicStage: (p) => inner.transitionEpicStage(p),
    createCommentThread: (p) => inner.createCommentThread(p),
    replyToCommentThread: (i) => inner.replyToCommentThread(i),
    resolveCommentThread: (i) => inner.resolveCommentThread(i),
    reopenCommentThread: (i) => inner.reopenCommentThread(i),
    markCommentThreadRead: (i) => inner.markCommentThreadRead(i),
    sendPlanningStageAnswers: (i) => inner.sendPlanningStageAnswers(i),
    acknowledgeAgentEdit: (i) => inner.acknowledgeAgentEdit(i),
    notifyAgent: (i) => inner.notifyAgent(i),
    ...(runtimeReport === undefined ? {} : { getRuntimeReport: async () => runtimeReport }),
    resetDemoData: () =>
      inner.resetDemoData === undefined ? Promise.resolve() : inner.resetDemoData(),
    subscribe,
  }
}
