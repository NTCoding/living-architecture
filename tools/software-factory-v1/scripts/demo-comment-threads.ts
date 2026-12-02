import type {
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningAuthorRole,
  TextPassageAnchor,
  ThreadAnchorState,
  ThreadStatus,
} from '@software-factory/planning-published-language'

export const DEMO_EPIC_SLUG = 'software-factory-ux'

const THREAD_SEED_START = '2026-11-28T09:00:00.000Z'

const UNBROKEN_TOKEN = `${'9f2c1a7b5e4d3068'.repeat(12)}9f2c1a7b`

const WORD_RUN_SOURCE =
  'The margin holds a discussion beside the document it is about, so the page the reader is reading never moves while somebody writes.'

const HUMAN_BODIES: readonly string[] = [
  'Navy Command Frame plus the X-Axis ruler is the direction. Keep it.',
  'The cards must never grow the page while I am typing in them.',
  'Twenty five threads is a normal afternoon here, so the sample needs twenty five.',
  'A long unbroken token such as a hash must wrap inside the plate, not run off it.',
  'Resolved threads belong out of the way but one click from being back.',
  'This thread should keep its own height and leave the document column alone.',
  'Reply stays the primary action and resolve stays quiet.',
  'Alt+Enter sends, Enter is a newline. That part feels right.',
]

const AGENT_BODIES: readonly string[] = [
  'Recorded. The margin scrolls inside its own seat and the page keeps its height.',
  'Wrapped the plate body so a long word breaks instead of pushing the plate wider.',
  'Added the four line clamp with a more control, and the whole message opens in place.',
  'Collapsed resolved threads behind a hide and show control in the margin header.',
  'Seeded the demo epic with twenty five threads so the margin is measured against real weight.',
  'Replied, and left the passage anchor untouched so the plate stays level with its passage.',
  'Confirmed the composer holds twenty lines and the document scroll height does not change.',
  'Kept every applied edit on the epic so the workspace shows the full discussion history.',
]

type LongBodyKind = 'none' | 'word-run' | 'unbroken-token'

interface DemoThreadPlan {
  readonly id: string
  readonly quote: string
  readonly prefix: string
  readonly suffix: string
  readonly headingPath: string
  readonly anchorState: ThreadAnchorState
  readonly status: ThreadStatus
  readonly messageCount: number
  readonly carriesLongBody: LongBodyKind
}

const THREAD_PLANS: readonly DemoThreadPlan[] = [
  {
    id: 'T-01',
    quote: 'refractive frosted glass panels and connected flow-node topology',
    prefix: 'paired with ',
    suffix: '.',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 2,
    carriesLongBody: 'none',
  },
  {
    id: 'T-02',
    quote: 'amber pulsing badge in the left rail',
    prefix: 'Show an ',
    suffix: ' when runs stall.',
    headingPath: '1. Overview > Signal Rules',
    anchorState: 'detached',
    status: 'open',
    messageCount: 1,
    carriesLongBody: 'none',
  },
  {
    id: 'T-03',
    quote: 'The Software Factory unifies collaborative planning documents',
    prefix: '',
    suffix: ', GitHub milestone delivery',
    headingPath: '1. Overview',
    anchorState: 'attached',
    status: 'resolved',
    messageCount: 3,
    carriesLongBody: 'none',
  },
  {
    id: 'T-04',
    quote: 'GitHub milestone delivery',
    prefix: 'planning documents, ',
    suffix: ', and read-only',
    headingPath: '1. Overview',
    anchorState: 'attached',
    status: 'open',
    messageCount: 4,
    carriesLongBody: 'word-run',
  },
  {
    id: 'T-05',
    quote: 'read-only Mastra execution telemetry',
    prefix: 'delivery, and ',
    suffix: ' in a single desktop workspace',
    headingPath: '1. Overview',
    anchorState: 'attached',
    status: 'open',
    messageCount: 5,
    carriesLongBody: 'none',
  },
  {
    id: 'T-06',
    quote: 'in a single desktop workspace',
    prefix: 'telemetry ',
    suffix: '.',
    headingPath: '1. Overview',
    anchorState: 'attached',
    status: 'resolved',
    messageCount: 6,
    carriesLongBody: 'none',
  },
  {
    id: 'T-07',
    quote: 'The Living Architecture Software Factory adopts',
    prefix: '',
    suffix: ' Living CAD',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 7,
    carriesLongBody: 'unbroken-token',
  },
  {
    id: 'T-08',
    quote: 'Living CAD — Navy Command Frame & X-Axis Ruler',
    prefix: 'adopts ',
    suffix: ': static precision',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 8,
    carriesLongBody: 'none',
  },
  {
    id: 'T-09',
    quote: 'static precision drafting chrome',
    prefix: ': ',
    suffix: ' paired with',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'resolved',
    messageCount: 9,
    carriesLongBody: 'none',
  },
  {
    id: 'T-10',
    quote: 'connected flow-node topology',
    prefix: 'glass panels and ',
    suffix: '.',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 10,
    carriesLongBody: 'none',
  },
  {
    id: 'T-11',
    quote: 'The milestone tickets for this epic are grouped at stage 10, Planning complete.',
    prefix: '',
    suffix: '',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 11,
    carriesLongBody: 'none',
  },
  {
    id: 'T-12',
    quote: 'stationary conveyor ribbon across the epic header',
    prefix: 'A ',
    suffix: ' while a run is live.',
    headingPath: '1. Overview > Signal Rules',
    anchorState: 'detached',
    status: 'resolved',
    messageCount: 12,
    carriesLongBody: 'none',
  },
  {
    id: 'T-13',
    quote: 'Product Decision',
    prefix: '## 2. ',
    suffix: '',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 1,
    carriesLongBody: 'none',
  },
  {
    id: 'T-14',
    quote: 'Overview',
    prefix: '## 1. ',
    suffix: '',
    headingPath: '1. Overview',
    anchorState: 'attached',
    status: 'open',
    messageCount: 2,
    carriesLongBody: 'none',
  },
  {
    id: 'T-15',
    quote: 'inbox tray icon in the top-right corner',
    prefix: 'An ',
    suffix: ' with no label.',
    headingPath: '1. Overview > Signal Rules',
    anchorState: 'detached',
    status: 'resolved',
    messageCount: 3,
    carriesLongBody: 'none',
  },
  {
    id: 'T-16',
    quote: 'paired with refractive frosted glass panels',
    prefix: 'chrome ',
    suffix: ' and connected',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 4,
    carriesLongBody: 'word-run',
  },
  {
    id: 'T-17',
    quote: 'continuous scanning animation on the run detail card',
    prefix: 'Drop the ',
    suffix: '.',
    headingPath: '2. Product Decision',
    anchorState: 'detached',
    status: 'open',
    messageCount: 5,
    carriesLongBody: 'none',
  },
  {
    id: 'T-18',
    quote: 'green status pill under every milestone',
    prefix: 'A ',
    suffix: ' repeated the stage colour.',
    headingPath: '2. Product Decision',
    anchorState: 'detached',
    status: 'resolved',
    messageCount: 6,
    carriesLongBody: 'none',
  },
  {
    id: 'T-19',
    quote: 'The Software Factory unifies collaborative planning documents',
    prefix: '',
    suffix: ', GitHub milestone delivery',
    headingPath: '1. Overview',
    anchorState: 'attached',
    status: 'open',
    messageCount: 7,
    carriesLongBody: 'none',
  },
  {
    id: 'T-20',
    quote: 'read-only Mastra execution telemetry',
    prefix: 'delivery, and ',
    suffix: ' in a single desktop workspace',
    headingPath: '1. Overview',
    anchorState: 'attached',
    status: 'open',
    messageCount: 8,
    carriesLongBody: 'none',
  },
  {
    id: 'T-21',
    quote: 'side panel listing every document in the epic',
    prefix: 'The ',
    suffix: ' duplicated the rail.',
    headingPath: '1. Overview',
    anchorState: 'detached',
    status: 'resolved',
    messageCount: 9,
    carriesLongBody: 'none',
  },
  {
    id: 'T-22',
    quote: 'static precision drafting chrome',
    prefix: ': ',
    suffix: ' paired with',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 10,
    carriesLongBody: 'none',
  },
  {
    id: 'T-23',
    quote: 'Living CAD — Navy Command Frame & X-Axis Ruler',
    prefix: 'adopts ',
    suffix: ': static precision',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 11,
    carriesLongBody: 'none',
  },
  {
    id: 'T-24',
    quote: 'nested tabs inside the document header',
    prefix: 'The ',
    suffix: ' hid the gate bar.',
    headingPath: '1. Overview',
    anchorState: 'detached',
    status: 'resolved',
    messageCount: 12,
    carriesLongBody: 'none',
  },
  {
    id: 'T-25',
    quote: 'connected flow-node topology',
    prefix: 'glass panels and ',
    suffix: '.',
    headingPath: '2. Product Decision',
    anchorState: 'attached',
    status: 'open',
    messageCount: 6,
    carriesLongBody: 'none',
  },
]

function buildWordRun(wordCount: number): string {
  const words = WORD_RUN_SOURCE.trim().split(/\s+/)
  return Array.from({ length: wordCount }, (_, index) => words[index % words.length]).join(' ')
}

function buildMessageBody(plan: DemoThreadPlan, messageIndex: number): string {
  if (plan.carriesLongBody === 'word-run' && messageIndex === 1) {
    return buildWordRun(400)
  }
  if (plan.carriesLongBody === 'unbroken-token' && messageIndex === 2) {
    return `The extraction run reported ${UNBROKEN_TOKEN} for the unchanged packages.`
  }
  const humanLine = HUMAN_BODIES[messageIndex % HUMAN_BODIES.length] ?? HUMAN_BODIES[0]
  const agentLine = AGENT_BODIES[messageIndex % AGENT_BODIES.length] ?? AGENT_BODIES[0]
  return messageIndex % 2 === 0 ? humanLine : agentLine
}

function timestampAt(minutesAfterStart: number): string {
  return new Date(Date.parse(THREAD_SEED_START) + minutesAfterStart * 60000).toISOString()
}

function buildMessages(
  plan: DemoThreadPlan,
  threadIndex: number,
): readonly CommentMessageSnapshot[] {
  return Array.from({ length: plan.messageCount }, (_, messageIndex) => {
    const author: PlanningAuthorRole = messageIndex % 2 === 0 ? 'human' : 'agent'
    return {
      id: `${plan.id.toLowerCase()}-m${String(messageIndex + 1).padStart(2, '0')}`,
      author,
      body: buildMessageBody(plan, messageIndex),
      createdAt: timestampAt(threadIndex * 7 + messageIndex * 3),
    }
  })
}

function buildAnchor(plan: DemoThreadPlan): TextPassageAnchor {
  return {
    quote: plan.quote,
    prefix: plan.prefix,
    suffix: plan.suffix,
    headingPath: plan.headingPath,
  }
}

const UNREAD_THREAD_STEP = 5

function readMarkFor(
  messages: readonly CommentMessageSnapshot[],
  threadIndex: number,
): string | undefined {
  if (threadIndex % UNREAD_THREAD_STEP === 0 && messages.length > 1) {
    return messages[0]?.id
  }
  return messages[messages.length - 1]?.id
}

function buildThread(plan: DemoThreadPlan, threadIndex: number): CommentThreadSnapshot {
  const messages = buildMessages(plan, threadIndex)
  const lastMessage = messages[messages.length - 1]
  const readMark = readMarkFor(messages, threadIndex)
  return {
    id: plan.id,
    epicSlug: DEMO_EPIC_SLUG,
    docType: 'prd',
    anchor: buildAnchor(plan),
    anchorState: plan.anchorState,
    status: plan.status,
    ...(readMark === undefined ? {} : { lastReadMessageId: readMark }),
    messages,
    createdAt: messages[0]?.createdAt ?? timestampAt(0),
    updatedAt: lastMessage?.createdAt ?? timestampAt(0),
  }
}

/** @riviere-role external-client-model */
export const DEMO_EPIC_COMMENT_THREADS: readonly CommentThreadSnapshot[] = THREAD_PLANS.map(
  (plan, threadIndex) => buildThread(plan, threadIndex),
)
