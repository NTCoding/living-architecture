import type { MockupThread } from './mockup-thread-card'

const NO_THREADS: readonly MockupThread[] = []

const DRAFT_THREAD: readonly MockupThread[] = [
  {
    id: 'C-01',
    quote: 'Nothing in the repository says which epic is waiting',
    status: 'open',
    messages: 3,
    lastReply: '2 MIN AGO',
    unread: 1,
    you: 'That sentence is a claim about the product. Say what I cannot do instead.',
    agent: 'Rewritten. Take it or pick the other wording.',
    options: [
      { label: 'Nothing tells me which epic is waiting', detail: 'Names what you cannot do.' },
      { label: 'I run a command per epic', detail: 'Names the cost instead.' },
    ],
  },
]

/** @riviere-role ui-component */
const APPROVAL_THREAD: readonly MockupThread[] = [
  {
    id: 'C-04',
    quote: 'Every approval is recorded with who gave it and when',
    status: 'open',
    messages: 2,
    lastReply: '10 MIN AGO',
    unread: 1,
    you: 'Recording who approved a stage is an audit trail, not a requirement.',
    agent: 'You asked for approvals to be visible to someone else, and that needs a record. Say if you would rather drop it and I will take the requirement out.',
  },
  {
    id: 'C-03',
    quote: 'Six epics are in flight at once',
    status: 'resolved',
    messages: 2,
    lastReply: 'YESTERDAY',
    unread: 0,
    you: 'Six epics is an example, not a number in the problem.',
    agent: 'Removed the number.',
  },
]

/** @riviere-role ui-component */
const QUESTION_THREAD: readonly MockupThread[] = [
  {
    id: 'C-01',
    quote: 'The stage machine lives in the planning packages',
    status: 'open',
    messages: 2,
    lastReply: '1 HOUR AGO',
    unread: 0,
    you: 'Why does the stage machine live in the planning packages?',
    agent: 'Because the web app and the CLI both read it. I cannot write the rest of this section until you answer the question below.',
    options: [
      { label: 'Yes, the BFF may run the agent', detail: 'Then the stage machine only serves reads.' },
      { label: 'No, the BFF only queues work', detail: 'Then it needs a queue and a runner.' },
    ],
  },
]

/** @riviere-role ui-component */
const BLOCKER_THREAD: readonly MockupThread[] = [
  {
    id: 'C-01',
    quote: 'Éclair Filters runs delivery first',
    status: 'open',
    messages: 2,
    lastReply: '3 HOURS AGO',
    unread: 0,
    you: 'Éclair Filters runs delivery first.',
    agent: 'Noted. That clears blocker 1, and blocker 2 clears itself when task creation runs on a page for the first time.',
  },
]

/** @riviere-role ui-component */
const DELIVERY_THREAD: readonly MockupThread[] = [
  {
    id: 'C-01',
    quote: 'M1 and M2 ship as one release',
    status: 'open',
    messages: 4,
    lastReply: 'TODAY',
    unread: 1,
    you: 'M1 and M2 ships as two releases, not one.',
    agent: 'Split. I need one more answer before the plan is whole.',
    options: [
      { label: 'Two releases', detail: 'M1 ships when the rail works.' },
      { label: 'One release', detail: 'Nothing ships until the comments work too.' },
    ],
  },
]


const BY_KIND = {
  none: NO_THREADS,
  draft: DRAFT_THREAD,
  approval: APPROVAL_THREAD,
  question: QUESTION_THREAD,
  blocker: BLOCKER_THREAD,
  delivery: DELIVERY_THREAD,
} as const

/** @riviere-role ui-component */
export function mockupThreads(kind: keyof typeof BY_KIND): readonly MockupThread[] {
  return BY_KIND[kind]
}
