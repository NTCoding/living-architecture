import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { message, renderMargin, thread } from './__fixtures__/comment-thread-margin-fixtures'
import { openFullThread, revealThread } from './__fixtures__/workspace-dom-fixtures'

const REPLY_BUTTON_STYLES = [
  { button: 'Reply', style: 'bg-[var(--cad-navy)]' },
  { button: 'Resolve', style: 'bg-transparent' },
]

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

  it('shows only the threads of the document that is open', () => {
    renderMargin({
      docType: 'architecture',
      threads: [thread({}), thread({ id: 'A-01', docType: 'architecture' })],
    })

    expect(screen.getByText('Threads (1)')).toBeInTheDocument()
    expect(screen.getByTestId('thread-card-A-01')).toBeInTheDocument()
    expect(screen.queryByTestId('thread-card-T-01')).not.toBeInTheDocument()
  })

  it('names a thread by its id on its plate', () => {
    renderMargin({})

    expect(screen.getByRole('button', { name: 'Focus thread T-01' })).toHaveTextContent('T-01')
  })

  it('counts the messages of a thread on its plate', () => {
    renderMargin({})

    expect(
      within(screen.getByTestId('thread-card-T-01')).getByText('2 messages'),
    ).toBeInTheDocument()
  })

  it('keeps the messages of a thread hidden while its plate is folded', () => {
    renderMargin({})

    expect(screen.queryByText('Say it plainer.')).not.toBeInTheDocument()
  })

  it('offers the buttons Focus, Show the passage, Show thread on a folded plate', () => {
    renderMargin({})

    expect(
      within(screen.getByTestId('thread-card-T-01'))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toStrictEqual(['Focus thread T-01', 'Show the passage for T-01', 'Show thread T-01'])
  })

  it('tells assistive technology a plate is folded until the reader opens it', () => {
    renderMargin({})

    expect(screen.getByRole('button', { name: 'Show thread T-01' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('renames the Show thread button to Hide thread once the plate is open', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await user.click(screen.getByRole('button', { name: 'Show thread T-01' }))

    expect(screen.queryByRole('button', { name: 'Show thread T-01' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hide thread T-01' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('shows the messages of a thread once its plate is open', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(screen.getByText('Say it plainer.')).toBeInTheDocument()
  })

  it('quotes the passage of a thread once its plate is open', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(screen.getByText('“refractive frosted glass panels”')).toBeInTheDocument()
  })

  it('offers a reply box once the plate of a thread is open', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(screen.getByLabelText('Reply to T-01')).toBeInTheDocument()
  })

  it.each(REPLY_BUTTON_STYLES)('gives $button the style $style on a plate', async (styled) => {
    const user = userEvent.setup()
    renderMargin({})

    await revealThread(user, 'T-01')

    expect(screen.getByRole('button', { name: styled.button })).toHaveClass(styled.style)
  })

  it.each(REPLY_BUTTON_STYLES)(
    'gives $button the style $style in the full thread',
    async (styled) => {
      const user = userEvent.setup()
      renderMargin({})

      await openFullThread(user, 'T-01')

      expect(
        within(screen.getByRole('dialog')).getByRole('button', { name: styled.button }),
      ).toHaveClass(styled.style)
    },
  )

  it('opens only the plate the reader unfolds', async () => {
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

  it('folds an open plate when the reader presses Hide thread', async () => {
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

  it('folds every plate again after the margin remounts', async () => {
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

  it('marks a detached thread PASSAGE CHANGED', () => {
    renderMargin({ threads: [thread({ anchorState: 'detached' })] })

    expect(screen.getByText('PASSAGE CHANGED')).toBeInTheDocument()
  })

  it('tells assistive technology that a thread is detached from its passage', () => {
    renderMargin({ threads: [thread({ anchorState: 'detached' })] })

    expect(
      screen.getByRole('button', { name: 'Focus thread T-01, detached from the passage' }),
    ).toBeInTheDocument()
  })

  it('counts a single message in the singular', () => {
    renderMargin({ threads: [thread({ messages: [message({ id: 'M-03' })] })] })

    expect(screen.getByText('1 message')).toBeInTheDocument()
  })

  it('marks only the plate of the selected thread as active', () => {
    renderMargin({ threads: [thread({}), thread({ id: 'T-02' })], selectedThreadId: 'T-01' })

    expect(screen.getByTestId('thread-card-T-01')).toHaveClass('cad-callout-halo-active')
    expect(screen.getByTestId('thread-card-T-01')).toHaveAttribute('data-comment-active', 'true')
    expect(screen.getByTestId('thread-card-T-02')).toHaveAttribute('data-comment-active', 'false')
    expect(screen.getByRole('button', { name: 'Focus thread T-01' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('calls onSelectThread when the reader presses Focus thread', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await user.click(screen.getByRole('button', { name: 'Focus thread T-01' }))

    expect(handlers.onSelectThread).toHaveBeenCalledWith('T-01')
  })

  it('calls onCollapse when the reader presses Collapse threads panel', async () => {
    const user = userEvent.setup()
    const handlers = renderMargin({})

    await user.click(screen.getByRole('button', { name: 'Collapse threads panel' }))

    expect(handlers.onCollapse).toHaveBeenCalledTimes(1)
  })

  it('opens the full thread when the reader presses Open full size', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await openFullThread(user, 'T-01')

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Thread T-01')).toBeInTheDocument()
    expect(within(dialog).getByText('Say it plainer.')).toBeInTheDocument()
  })

  it('closes the full thread when the reader presses Close modal', async () => {
    const user = userEvent.setup()
    renderMargin({})

    await openFullThread(user, 'T-01')
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Close modal' }),
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows nothing but “Threads (0)” when there is neither a thread nor a draft', () => {
    renderMargin({ threads: [] })

    expect(screen.getByRole('complementary', { name: 'Document margin threads' }).textContent).toBe(
      'Threads (0)',
    )
    expect(screen.queryByTestId('new-thread-card')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^Focus thread/ })).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /resolved/ })).not.toBeInTheDocument()
  })
})
