import type {
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningAuthorRole,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { DEMO_EPIC_PRD, DEMO_EPIC_SLUG } from './demo-epic'

const THREAD_SEED_START = '2026-11-28T09:00:00.000Z'

/** A word of 200 characters, so the browser tests can check that it wraps inside the comment. */
const UNBROKEN_WORD = `${'9f2c1a7b5e4d3068'.repeat(12)}9f2c1a7b`

interface DemoConversation {
  readonly quote: string
  /** The passage that the quote comes from is gone. */
  readonly passageGone?: true
  readonly resolved?: true
  /** The maintainer writes the first message, and the two of them take turns after it. */
  readonly messages: readonly [string, ...string[]]
}

const CONVERSATIONS: readonly DemoConversation[] = [
  {
    quote: "A stage can't be approved while a comment is open",
    messages: [
      'Does this also count for a comment that is only a note to myself?',
      'Yes. Resolve the note first. It stays in the list of resolved comments, so you can read it later.',
    ],
  },
  {
    quote: 'a badge in the side menu',
    passageGone: true,
    messages: [
      'Where does this go when the menu is hidden? I would put the number in the top bar.',
    ],
  },
  {
    quote: 'from one place',
    resolved: true,
    messages: [
      'Does this include the review of the pull request?',
      'No. The review stays on GitHub. The section about the tickets says so now.',
      'Good.',
    ],
  },
  {
    quote: 'The agent asks questions first',
    messages: [
      'What happens when I have no answer to one of them?',
      'You can leave it empty. The agent then writes down what it assumed, and it puts that assumption at the top of the draft, so you see it before anything else. An assumption is easier to correct than an empty document. When more than half of the questions stay empty, the agent asks a second round with simpler questions. It never asks a third round, because a draft that you can comment on is quicker for both of you than another list of questions. The same rule holds for every stage, from the problem definition to the delivery plan.',
      'Fine. Keep the second round short.',
      'It has three questions at most.',
    ],
  },
  {
    quote: 'several epics move at the same time',
    messages: [
      'I had four last month. Please design for that.',
      'Do you want the number in this text, or only in the way that we test it?',
      'Only in the test.',
    ],
  },
  {
    quote: 'from the problem to the tickets on GitHub',
    resolved: true,
    messages: ['Who writes the tickets?', 'The agent does, when you approve the stage before it.'],
  },
  {
    quote: 'marked as slow',
    messages: [
      'Slow compared to what?',
      'Compared to the same step of the last ten tickets.',
      `This commit was marked, and it was fine: ${UNBROKEN_WORD}`,
    ],
  },
  {
    quote: 'opens the place where the maintainer can act',
    messages: [
      'One click, please. Not a page that has another link on it.',
      'Yes. The item opens the comment, the question or the ticket itself.',
    ],
  },
  {
    quote: 'The maintainer of this repository is the only user',
    resolved: true,
    messages: ['Correct. No accounts and no roles.', 'Noted. I removed the part about roles.'],
  },
  {
    quote: 'The factory never merges it',
    messages: [
      'Not even when every check is green?',
      'Not even then. You are the only one who merges.',
      'Can the factory tell me that the checks are green?',
      'It links to the pull request. GitHub shows the checks there.',
      'That is enough for now.',
    ],
  },
  {
    quote: 'the comment keeps the words that it was about',
    messages: [
      'How do I see that the passage changed?',
      'The comment says “Passage changed” and still shows the old words.',
    ],
  },
  {
    quote: 'a moving line across the top of the page',
    passageGone: true,
    resolved: true,
    messages: ['Remove this. Nothing should move while I read.', 'Removed.'],
  },
  {
    quote: 'Who it is for',
    messages: ['This section is the one that I want to keep short.'],
  },
  {
    quote: 'The inbox',
    messages: [
      'Do I get an item for every reply?',
      'Yes, one for each comment. It goes away when you open the comment.',
      'Good, but not for my own replies.',
    ],
  },
  {
    quote: 'They plan in the morning',
    resolved: true,
    messages: ['Most days, yes.', 'I left it in as an example.'],
  },
  {
    quote: 'The stages after it then need a new approval',
    messages: [
      'All of them, or only the ones that use what changed?',
      'All of them. The agent can’t know which sentence a later document depends on.',
    ],
  },
  {
    quote: 'because nobody sees it',
    messages: ['This is the real reason for the epic. Can it move to the first sentence?'],
  },
  {
    quote: 'Resolved comments are hidden',
    resolved: true,
    messages: ['How do I get one back?', 'With one click above the comments. I added it.'],
  },
  {
    quote: 'they read every document before they approve it',
    messages: [
      'Then the documents have to be short.',
      'I keep each one under three pages.',
      'Two would be better.',
    ],
  },
  {
    quote: 'a second list of documents on the right',
    passageGone: true,
    messages: ['We already have the stages on the left. Do we need this?'],
  },
  {
    quote: 'the ticket stops and the question goes to the inbox',
    resolved: true,
    messages: ['And after my answer?', 'The agents continue where they stopped.'],
  },
  {
    quote: 'Several people who plan the same epic at the same time',
    messages: [
      'Agreed. What happens when I have the same document open twice?',
      'The second one tells you that the text changed, and it keeps what you typed.',
      'That works.',
    ],
  },
  {
    quote: 'opens the place where the maintainer can act',
    messages: ['Does this work for a pull request too? It is on GitHub.'],
  },
  {
    quote: 'A view for a phone',
    resolved: true,
    messages: ['Later, maybe.', 'I wrote it down as an idea for later.'],
  },
  {
    quote: 'without opening a terminal',
    messages: [
      'The agent itself still starts in a terminal.',
      'You start it once in the morning. Do you want to say that here?',
      'Yes, add one sentence.',
    ],
  },
]

const ANCHOR_CONTEXT_LENGTH = 24
const MARKDOWN_LINE_START = /^(?:#+|-) /

function anchorFor(conversation: DemoConversation): TextPassageAnchor {
  const { quote } = conversation
  const lines = DEMO_EPIC_PRD.split('\n')
  const lineIndex = lines.findIndex((line) => line.includes(quote))
  const headingPath =
    lines
      .slice(0, lineIndex + 1)
      .findLast((line) => line.startsWith('#'))
      ?.replace(MARKDOWN_LINE_START, '') ?? 'Planning an epic'
  if (conversation.passageGone === true) {
    return { quote, prefix: 'There is ', suffix: ' for this.', headingPath }
  }
  const [before = '', after = ''] = String(lines[lineIndex])
    .replace(MARKDOWN_LINE_START, '')
    .split(quote)
  return {
    quote,
    prefix: before.slice(-ANCHOR_CONTEXT_LENGTH),
    suffix: after.slice(0, ANCHOR_CONTEXT_LENGTH),
    headingPath,
  }
}

function timestampAt(minutesAfterStart: number): string {
  return new Date(Date.parse(THREAD_SEED_START) + minutesAfterStart * 60000).toISOString()
}

function messagesOf(
  conversation: DemoConversation,
  threadId: string,
  threadIndex: number,
): readonly CommentMessageSnapshot[] {
  return conversation.messages.map((body, messageIndex) => {
    const author: PlanningAuthorRole = messageIndex % 2 === 0 ? 'human' : 'agent'
    return {
      id: `${threadId.toLowerCase()}-m${String(messageIndex + 1).padStart(2, '0')}`,
      author,
      body,
      createdAt: timestampAt(threadIndex * 7 + messageIndex * 3),
    }
  })
}

const UNREAD_THREAD_STEP = 5

function readMarkFor(
  messages: readonly CommentMessageSnapshot[],
  threadIndex: number,
): string | undefined {
  const newestRead = threadIndex % UNREAD_THREAD_STEP === 0 ? messages.at(0) : messages.at(-1)
  return newestRead?.id
}

function threadOf(conversation: DemoConversation, threadIndex: number): CommentThreadSnapshot {
  const id = `T-${String(threadIndex + 1).padStart(2, '0')}`
  const messages = messagesOf(conversation, id, threadIndex)
  const startedAt = timestampAt(threadIndex * 7)
  return {
    id,
    epicSlug: DEMO_EPIC_SLUG,
    docType: 'prd',
    anchor: anchorFor(conversation),
    anchorState: conversation.passageGone === true ? 'detached' : 'attached',
    status: conversation.resolved === true ? 'resolved' : 'open',
    lastReadMessageId: readMarkFor(messages, threadIndex),
    messages,
    createdAt: startedAt,
    updatedAt: messages.at(-1)?.createdAt ?? startedAt,
  }
}

export const DEMO_EPIC_COMMENT_THREADS: readonly CommentThreadSnapshot[] =
  CONVERSATIONS.map(threadOf)
