import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ELEMENT_HEIGHT_DESCRIPTORS,
  marginSurface,
  openFullThread,
  plateArea,
  plateFrame,
  plateWrapper,
  revealThread,
  stubBox,
  stubPlateHeights,
  stubTruncatedMessages,
} from './__fixtures__/workspace-dom-fixtures'
import {
  DISCUSSION_THREAD_COUNT,
  FOUR_HUNDRED_WORD_REPLY,
  OPEN_THREADS_IN_DISCUSSION,
  PASSAGE,
  RESOLVED_THREADS_IN_DISCUSSION,
  SUBMIT_KEYSTROKES,
  TWO_HUNDRED_CHARACTER_WORD,
  discussionThreads,
  message,
  renderMargin,
  thread,
} from './__fixtures__/comment-thread-margin-fixtures'

afterEach(() => {
  for (const [name, descriptor] of ELEMENT_HEIGHT_DESCRIPTORS) {
    if (descriptor === undefined) Reflect.deleteProperty(Element.prototype, name)
    else Object.defineProperty(Element.prototype, name, descriptor)
  }
})

describe('CommentThreadsMargin', () => {
  it('counts the threads of the open document in the margin header', () => {
    renderMargin({
      threads: [
        thread({}),
        thread({ id: 'T-02', anchorState: 'detached', messages: [message({ id: 'M-03' })] }),
      ],
    })

    expect(screen.getByText('Threads (2)')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Focus thread/ })).toHaveLength(2)
  })

  it('sits each plate level with the passage it is about', async () => {
    const user = userEvent.setup()
    renderMargin({ passageTops: { 'T-01': 600 } })
    stubPlateHeights({ 'T-01': 63 })

    await revealThread(user, 'T-01')

    expect(plateWrapper('T-01')).toHaveStyle({ top: '500px' })
  })

  it('stacks attached callout plates sequentially with detached plates placed last', async () => {
    const user = userEvent.setup()
    const threads = [
      thread({}),
      thread({ id: 'T-02' }),
      thread({ id: 'T-03', anchorState: 'detached' }),
    ]
    renderMargin({ threads, passageTops: { 'T-01': 300, 'T-02': 320 } })
    stubPlateHeights({ 'T-01': 63, 'T-02': 63, 'T-03': 63 })

    await revealThread(user, 'T-01')

    expect(plateWrapper('T-01')).toHaveStyle({ top: '200px' })
    expect(plateWrapper('T-02')).toHaveStyle({ top: '277px' })
    expect(plateWrapper('T-03')).toHaveStyle({ top: '354px' })
  })

  it('puts the new thread plate at the head of the plate area', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [], draftAnchor: PASSAGE })
    stubPlateHeights({ 'draft-thread': 120 })

    await user.type(screen.getByLabelText('New comment body'), 'Tie the ruler to the flow node.')

    expect(plateWrapper('draft-thread')).toHaveStyle({ top: '14px' })
  })

  it('places plates inside a non-scrolling data-plate-area layer', () => {
    renderMargin({})

    expect(plateArea()).toHaveAttribute('data-plate-area', 'threads')
    expect(marginSurface().querySelector('[data-plate-viewport]')).toBeNull()
  })

  it('holds a plate level with its passage when the one scroll seat scrolls both of them', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({ passageTops: { 'T-01': 600 } })
    stubPlateHeights({ 'T-01': 63 })

    await revealThread(user, 'T-01')
    expect(plateWrapper('T-01')).toHaveStyle({ top: '500px' })

    // The workspace scrolls once: the passage and the plate layer both rise 240px in the window, so
    // the plate keeps the place it was given beside its passage.
    stubBox(plateArea(), -140, 800)
    margin.rerenderPassageTops({ 'T-01': 360 })

    expect(plateWrapper('T-01')).toHaveStyle({ top: '500px' })
  })

  it('slides the plates below a plate that grew after it was put in place', async () => {
    const user = userEvent.setup()
    stubTruncatedMessages()
    renderMargin({
      threads: [
        thread({ messages: [message({ body: FOUR_HUNDRED_WORD_REPLY })] }),
        thread({ id: 'T-02' }),
      ],
      passageTops: { 'T-01': 300, 'T-02': 320 },
    })
    stubPlateHeights({ 'T-01': 63, 'T-02': 63 })

    await revealThread(user, 'T-01')
    expect(plateWrapper('T-02')).toHaveStyle({ top: '277px' })

    stubBox(plateFrame('T-01'), 200, 400)
    stubBox(plateWrapper('T-01'), 0, 400)
    await user.click(screen.getByRole('button', { name: 'Show the whole message M-01' }))

    expect(plateWrapper('T-02')).toHaveStyle({ top: '614px' })
  })

  it('renders each thread inside a collapsed plate displaying id with message count', () => {
    renderMargin({})

    const plate = within(screen.getByTestId('thread-card-T-01'))
    expect(plate.getByRole('button', { name: 'Focus thread T-01' })).toHaveTextContent('T-01')
    expect(plate.getByText('2 messages')).toBeInTheDocument()
    expect(plate.queryByText('Say it plainer.')).not.toBeInTheDocument()
    expect(
      plate.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
    ).toStrictEqual(['Focus thread T-01', 'Show the passage for T-01', 'Show thread T-01'])
  })

  it('updates disclosure aria-label from Show to Hide when expanded', async () => {
    const user = userEvent.setup()
    renderMargin({})

    const plate = screen.getByTestId('thread-card-T-01')
    const disclosure = within(plate).getByRole('button', { name: 'Show thread T-01' })
    expect(disclosure).toHaveAttribute('aria-expanded', 'false')

    await user.click(disclosure)

    expect(
      within(plate).queryByRole('button', { name: 'Show thread T-01' }),
    ).not.toBeInTheDocument()
    expect(within(plate).getByRole('button', { name: 'Hide thread T-01' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('displays messages, quote, reply box, expand action once opened', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    const plate = within(screen.getByTestId('thread-card-T-01'))
    expect(plate.getByText('Say it plainer.')).toBeInTheDocument()
    expect(plate.getByText('“refractive frosted glass panels”')).toBeInTheDocument()
    expect(plate.getByLabelText('Reply to T-01')).toBeInTheDocument()
    expect(plate.getByRole('button', { name: 'Open T-01 full size' })).toBeInTheDocument()
  })

  it('styles Reply as filled navy keeping Resolve ghost-styled in both plate or dialog', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')
    const plate = screen.getByTestId('thread-card-T-01')
    expect(within(plate).getByRole('button', { name: 'Reply' })).toHaveClass('bg-[var(--cad-navy)]')
    expect(within(plate).getByRole('button', { name: 'Resolve' })).toHaveClass('bg-transparent')

    await user.click(within(plate).getByRole('button', { name: 'Open T-01 full size' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Reply' })).toHaveClass(
      'bg-[var(--cad-navy)]',
    )
    expect(within(dialog).getByRole('button', { name: 'Resolve' })).toHaveClass('bg-transparent')
  })

  it('expands only the clicked plate leaving sibling plates collapsed', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({}), thread({ id: 'T-02' })] })

    await revealThread(user, 'T-01')

    expect(
      within(screen.getByTestId('thread-card-T-01')).getByText('Say it plainer.'),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('thread-card-T-02')).queryByText('Say it plainer.'),
    ).not.toBeInTheDocument()
  })

  it('collapses an expanded plate back to collapsed disclosure on Hide click', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({}), thread({ id: 'T-02' })] })

    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Hide thread T-01' }))

    const plate = within(screen.getByTestId('thread-card-T-01'))
    expect(plate.getByRole('button', { name: 'Show thread T-01' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(plate.queryByLabelText('Reply to T-01')).not.toBeInTheDocument()
  })

  it('starts collapsed again after the margin remounts', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({})

    await revealThread(user, 'T-01')
    expect(screen.getByLabelText('Reply to T-01')).toBeInTheDocument()

    margin.unmount()
    renderMargin({})

    expect(screen.getByRole('button', { name: 'Show thread T-01' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByLabelText('Reply to T-01')).not.toBeInTheDocument()
  })

  it('names a detached thread as passage gone', () => {
    renderMargin({
      threads: [thread({ anchorState: 'detached', messages: [message({ id: 'M-03' })] })],
    })

    expect(screen.getByText('PASSAGE GONE')).toBeInTheDocument()
    expect(screen.getByText('1 message')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Focus thread T-01, detached from the passage' }),
    ).toBeInTheDocument()
  })

  it('displays the sixteen open threads hiding all nine resolved threads initially', () => {
    renderMargin({ threads: discussionThreads() })

    expect(screen.getByText('Threads (25)')).toBeInTheDocument()
    expect(screen.getByText(`${String(OPEN_THREADS_IN_DISCUSSION)} open`)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Focus thread/ })).toHaveLength(
      OPEN_THREADS_IN_DISCUSSION,
    )
    expect(screen.queryByText('RESOLVED')).not.toBeInTheDocument()
  })

  it('toggles visibility of all nine resolved threads via Show resolved control', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: discussionThreads() })

    await user.click(screen.getByRole('button', { name: 'Show resolved (9)' }))

    expect(screen.getAllByTestId(/^thread-card-/)).toHaveLength(DISCUSSION_THREAD_COUNT)
    expect(screen.getAllByText('RESOLVED')).toHaveLength(RESOLVED_THREADS_IN_DISCUSSION)

    await user.click(screen.getByRole('button', { name: 'Hide resolved (9)' }))

    expect(screen.getAllByTestId(/^thread-card-/)).toHaveLength(OPEN_THREADS_IN_DISCUSSION)
    expect(screen.getByRole('button', { name: 'Show resolved (9)' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('collapses a resolved thread to a single row showing id beside status', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))
    const plate = within(screen.getByTestId('thread-card-T-01'))

    expect(plate.getByRole('button', { name: 'Show thread T-01' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(plate.getByText('T-01')).toBeInTheDocument()
    expect(plate.getByText('RESOLVED')).toBeInTheDocument()
    expect(plate.queryByRole('button', { name: 'Focus thread T-01' })).not.toBeInTheDocument()
  })

  it('reopens the messages of a resolved thread from its single row without touching the status', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))
    const collapsed = screen.getByTestId('thread-card-T-01')
    expect(collapsed).toHaveClass('cad-callout-halo-recessed')
    expect(handlers.onReopenThread).not.toHaveBeenCalled()

    await revealThread(user, 'T-01')

    const opened = within(screen.getByTestId('thread-card-T-01'))
    expect(opened.getByText('2 messages')).toBeInTheDocument()
    expect(opened.getByRole('button', { name: 'Reopen' })).toBeInTheDocument()
  })

  it('lifts only the plate that is in focus', () => {
    renderMargin({ threads: [thread({}), thread({ id: 'T-02' })], selectedThreadId: 'T-01' })

    expect(screen.getByTestId('thread-card-T-01')).toHaveClass('cad-callout-halo-active')
    expect(screen.getByTestId('thread-card-T-01')).toHaveAttribute('data-comment-active', 'true')
    expect(screen.getByTestId('thread-card-T-02')).toHaveAttribute('data-comment-active', 'false')
    expect(screen.getByRole('button', { name: 'Focus thread T-01' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
  it('invokes onSelectThread when Focus thread button is pressed', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await user.click(screen.getByRole('button', { name: 'Focus thread T-01' }))

    expect(handlers.onSelectThread).toHaveBeenCalledWith('T-01')
  })

  it('invokes onCollapse when Collapse threads panel control is pressed', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))

    expect(handlers.onCollapse).toHaveBeenCalledTimes(1)
  })

  it('replies from the plate once the box has words in it', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Reply' }))
    expect(handlers.onReplyThread).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Reply to T-01'), 'Ruler ticks confirmed.')
    await user.click(screen.getByRole('button', { name: 'Reply' }))

    expect(handlers.onReplyThread).toHaveBeenCalledWith('T-01', 'Ruler ticks confirmed.')
  })

  it('holds the reply while the workspace is busy', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ busy: true })

    await revealThread(user, 'T-01')
    await user.type(screen.getByLabelText('Reply to T-01'), 'Dropped while busy.')
    await user.click(screen.getByRole('button', { name: 'Reply' }))

    expect(handlers.onReplyThread).not.toHaveBeenCalled()
  })

  it('sends nothing on Alt+Enter while the reply box holds no words', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await revealThread(user, 'T-01')
    await user.click(screen.getByLabelText('Reply to T-01'))
    await user.keyboard('{Alt>}{Enter}{/Alt}')

    expect(handlers.onReplyThread).not.toHaveBeenCalled()
  })

  it('resolves a thread from its plate', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Resolve' }))

    expect(handlers.onResolveThread).toHaveBeenCalledWith('T-01')
  })

  it('opens the full thread from the plate foot', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await openFullThread(user, 'T-01')

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Thread T-01')).toBeInTheDocument()
    expect(within(dialog).getByText('Say it plainer.')).toBeInTheDocument()
  })

  it('answers from the full thread', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await openFullThread(user, 'T-01')
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Reply' })).toBeDisabled()

    await user.type(screen.getByLabelText('Reply to T-01 full size'), 'Answered in the modal.')
    await user.click(within(dialog).getByRole('button', { name: 'Reply' }))

    expect(handlers.onReplyThread).toHaveBeenCalledWith('T-01', 'Answered in the modal.')
  })

  it('resolves a thread from the full-size thread dialog', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await openFullThread(user, 'T-01')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Resolve' }))
    expect(handlers.onResolveThread).toHaveBeenCalledWith('T-01')
  })

  it('closes the full thread again', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await openFullThread(user, 'T-01')
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Close modal' }),
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('invokes onReopenThread from the resolved plate Reopen control', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))
    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Reopen' }))

    expect(handlers.onReopenThread).toHaveBeenCalledWith('T-01')
  })

  it('invokes onReopenThread from the full-size thread dialog Reopen control', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [thread({ status: 'resolved' })] })

    await user.click(screen.getByRole('button', { name: 'Show resolved (1)' }))
    await revealThread(user, 'T-01')
    await user.click(screen.getByRole('button', { name: 'Open T-01 full size' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reopen' }))

    expect(handlers.onReopenThread).toHaveBeenCalledWith('T-01')
  })

  it('holds a posted message to four lines until the reader asks for the rest', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [thread({ messages: [message({ body: FOUR_HUNDRED_WORD_REPLY })] })] })

    await revealThread(user, 'T-01')

    expect(screen.getByTestId('thread-message-M-01')).toHaveClass('cad-comment-clamp-4')
  })

  it('reveals the whole message in place from the more control', async () => {
    const user = userEvent.setup()
    stubTruncatedMessages()
    renderMargin({ threads: [thread({ messages: [message({ body: FOUR_HUNDRED_WORD_REPLY })] })] })

    await revealThread(user, 'T-01')
    const plate = within(screen.getByTestId('thread-card-T-01'))
    await user.click(plate.getByRole('button', { name: 'Show the whole message M-01' }))

    expect(plate.getByTestId('thread-message-M-01')).not.toHaveClass('cad-comment-clamp-4')
    expect(plate.getByRole('button', { name: 'Show less of message M-01' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )

    await user.click(plate.getByRole('button', { name: 'Show less of message M-01' }))

    expect(plate.getByTestId('thread-message-M-01')).toHaveClass('cad-comment-clamp-4')
  })

  it('offers no more control for a message that fits in four lines', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(
      screen.queryByRole('button', { name: /^Show the whole message/ }),
    ).not.toBeInTheDocument()
  })

  it('wraps a two hundred character word inside the plate', async () => {
    const user = userEvent.setup()
    renderMargin({
      threads: [thread({ messages: [message({ body: TWO_HUNDRED_CHARACTER_WORD })] })],
    })

    await revealThread(user, 'T-01')

    expect(screen.getByTestId('thread-message-M-01')).toHaveClass('cad-comment-prose')
  })

  it('takes a reply in a multi line box that starts a new line on Enter', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await revealThread(user, 'T-01')
    const composer = screen.getByLabelText('Reply to T-01')
    expect(composer.tagName).toBe('TEXTAREA')
    expect(composer).toHaveClass('cad-comment-composer')

    await user.click(composer)
    await user.type(composer, 'Outer ring{Enter}inner reticle')

    expect(composer).toHaveValue('Outer ring\ninner reticle')
    expect(handlers.onReplyThread).not.toHaveBeenCalled()
  })

  it.each(SUBMIT_KEYSTROKES)(
    'sends the reply on $label and keeps its line breaks',
    async ({ keystroke }) => {
      const user = userEvent.setup()
      const handlers = renderMargin({})

      await revealThread(user, 'T-01')
      const composer = screen.getByLabelText('Reply to T-01')
      await user.click(composer)
      await user.type(composer, 'Outer ring{Enter}inner reticle')
      await user.keyboard(keystroke)

      expect(handlers.onReplyThread).toHaveBeenCalledWith('T-01', 'Outer ring\ninner reticle')
    },
  )

  it('sends the reply from the full thread on Alt+Enter', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await openFullThread(user, 'T-01')
    const composer = screen.getByLabelText('Reply to T-01 full size')
    await user.click(composer)
    await user.type(composer, 'Answered in the modal.')
    await user.keyboard('{Alt>}{Enter}{/Alt}')

    expect(handlers.onReplyThread).toHaveBeenCalledWith('T-01', 'Answered in the modal.')
  })

  it('writes a new thread on the selected passage', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [], draftAnchor: PASSAGE })

    const draftPlate = within(screen.getByTestId('new-thread-card'))
    expect(draftPlate.getByText('NEW THREAD · § PRD: Software Factory UX')).toBeInTheDocument()
    expect(draftPlate.getByText('“refractive frosted glass panels”')).toBeInTheDocument()

    await user.type(screen.getByLabelText('New comment body'), 'Tie the ruler to the flow node.')
    await user.click(screen.getByRole('button', { name: 'Post the comment' }))

    expect(handlers.onCreateThread).toHaveBeenCalledWith('Tie the ruler to the flow node.')
  })

  it('leaves the draft plate open while the thread plates stay collapsed', () => {
    renderMargin({ threads: [thread({})], draftAnchor: PASSAGE })

    const draftPlate = within(screen.getByTestId('new-thread-card'))
    expect(draftPlate.getByLabelText('New comment body')).toBeInTheDocument()
    expect(draftPlate.queryByRole('button', { name: /^Show thread/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show thread T-01' })).toBeInTheDocument()
  })

  it('cancels the draft thread', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({ threads: [], draftAnchor: PASSAGE })

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(handlers.onCancelDraftThread).toHaveBeenCalledTimes(1)
  })

  it('does not submit an empty new thread draft', async () => {
    const user = userEvent.setup()
    const empty = renderMargin({ threads: [], draftAnchor: PASSAGE })

    await user.click(screen.getByRole('button', { name: 'Post the comment' }))

    expect(empty.onCreateThread).not.toHaveBeenCalled()
  })

  it('blocks posting a new comment thread while the workspace is busy', async () => {
    const user = userEvent.setup()
    const busy = renderMargin({ threads: [], draftAnchor: PASSAGE, busy: true })

    await user.type(screen.getByLabelText('New comment body'), 'Written while busy.')
    await user.click(screen.getByRole('button', { name: 'Post the comment' }))

    expect(busy.onCreateThread).not.toHaveBeenCalled()
  })

  it('shows only the threads of the document that is open', () => {
    renderMargin({
      docType: 'architecture',
      threads: [thread({}), thread({ id: 'A-01', docType: 'architecture' })],
    })

    expect(screen.getByText('Threads (1)')).toBeInTheDocument()
    expect(screen.getByTestId('thread-card-A-01')).toBeInTheDocument()
    expect(screen.queryByTestId('thread-card-T-01')).not.toBeInTheDocument()
  })

  it('renders an empty margin header when neither threads nor draft exist', () => {
    renderMargin({ threads: [] })

    expect(screen.getByText('Threads (0)')).toBeInTheDocument()
    expect(screen.queryByTestId('new-thread-card')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^Focus thread/ })).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /resolved/ })).not.toBeInTheDocument()
  })

  it('says nothing below the header of a margin that holds no threads', () => {
    renderMargin({ threads: [] })

    expect(screen.getByRole('complementary', { name: 'Document margin threads' }).textContent).toBe(
      'Threads (0)',
    )
  })
})

describe('CommentThreadsMargin unread badges', () => {
  it('shows the count of messages created after the read mark', () => {
    renderMargin({
      threads: [
        thread({
          lastReadMessageId: 'M-01',
          messages: [
            message({}),
            message({ id: 'M-02', author: 'agent', body: 'Plainer wording below.' }),
            message({ id: 'M-03', body: 'Keep the second line.' }),
          ],
        }),
      ],
    })

    expect(screen.getByTestId('thread-unread-T-01')).toHaveTextContent('2 new')
  })

  it('shows no chip on a thread whose read mark is at the newest message', () => {
    renderMargin({ threads: [thread({ lastReadMessageId: 'M-02' })] })

    expect(screen.queryByTestId('thread-unread-T-01')).not.toBeInTheDocument()
  })

  it('shows no chip on a thread that predates read marks', () => {
    renderMargin({ threads: [thread({})] })

    expect(screen.queryByTestId('thread-unread-T-01')).not.toBeInTheDocument()
  })

  it('marks the thread read when the reader opens it', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({ threads: [thread({ lastReadMessageId: 'M-01' })] })

    await user.click(screen.getByRole('button', { name: 'Show thread T-01' }))

    expect(margin.onMarkThreadRead).toHaveBeenCalledWith('T-01')
  })

  it('drops the chip once opening the thread has marked it read', async () => {
    const user = userEvent.setup()
    const unread = thread({ lastReadMessageId: 'M-01' })
    const margin = renderMargin({ threads: [unread] })
    expect(screen.getByTestId('thread-unread-T-01')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show thread T-01' }))
    margin.rerenderThreads([thread({ lastReadMessageId: 'M-02' })])

    expect(screen.queryByTestId('thread-unread-T-01')).not.toBeInTheDocument()
  })
})

