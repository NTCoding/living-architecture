import type { AgentConversation } from '@software-factory/execution-telemetry-published-language'

const OLD_SNAPSHOTS: AgentConversation = {
  kind: 'problem',
  title: "3 old snapshot files don't say where to continue",
  raisedBy: 'implementer',
  context: `The ticket asks that every workflow can continue from the stage where it failed. That doesn't work for 3 old snapshot files, because the stage isn't in them:

\`\`\`
nightly.json, release.json, demo.json   { "graph": … }
new snapshot files                      { "stage": "link", "graph": … }
\`\`\`

If I delete them, these 3 workflows start again once, which takes 20 minutes each. If I keep them, I need 60 extra lines of code to work out the stage from the graph.`,
  request: 'Can I delete these 3 old files?',
  needs: 'I need a yes, or the files that I have to keep.',
  messages: [
    {
      from: 'person',
      text: 'Does the next release take longer if you delete release.json?',
      at: '2026-11-28T11:16:00.000Z',
    },
    {
      from: 'agent',
      text: "No. The last release finished, so there's nothing to continue. The next one starts from its first stage anyway.",
      at: '2026-11-28T11:17:00.000Z',
    },
  ],
  resolved: false,
  number: 1,
}

const SKIPPED_STAGES: AgentConversation = {
  kind: 'idea',
  title: 'Show which stages a workflow skips',
  raisedBy: 'implementer',
  context: `When a workflow continues, the terminal doesn't show which stages it skips. One extra line solves it:

\`\`\`
Continuing from link. Skipped: extract.
\`\`\`

It's 5 lines of code and 1 test. The ticket doesn't ask for this.`,
  request: 'Can I add this line as part of this ticket?',
  needs: 'I need a yes or a no. With a no, I finish the ticket without it.',
  messages: [],
  resolved: false,
  number: 2,
}

const SNAPSHOT_FOLDER: AgentConversation = {
  kind: 'problem',
  title: 'The ticket has no name for the snapshot folder',
  raisedBy: 'implementer',
  context:
    'The ticket says that a snapshot is a file, but not where the file goes. The other files of a workflow are in `.riviere/`, and Git ignores that folder.',
  request: 'Can I use `.riviere/snapshots`?',
  needs: 'I need a yes or another folder.',
  messages: [{ from: 'person', text: 'Yes.', at: '2026-11-28T11:12:00.000Z' }],
  resolved: true,
}

const FILE_FORMAT: AgentConversation = {
  kind: 'problem',
  title: 'The ticket and the PRD disagree on the file format',
  raisedBy: 'planner',
  context: 'The ticket asks for JSON. The PRD of the epic describes YAML in its section 4.',
  request: 'Is JSON the right one?',
  needs: 'I need the format before I can write the plan.',
  messages: [
    { from: 'person', text: 'JSON. I corrected the PRD.', at: '2026-11-28T11:07:00.000Z' },
  ],
  resolved: true,
}

/**
 * What the agents of the test ticket that stopped talked about with the person.
 * @riviere-role data-access-storage
 */
export function canonicalAgentConversations(): readonly AgentConversation[] {
  return [OLD_SNAPSHOTS, SKIPPED_STAGES, SNAPSHOT_FOLDER, FILE_FORMAT]
}
