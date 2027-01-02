import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { FactoryClientProvider } from '../../runtime/factory-context'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { StartRunDialog, type StartRunDialogProps } from './start-run-dialog'

const TICKET = { work: 'build-issue', number: 511, title: 'Store the file hashes' } as const
const REVIEW_COMMENTS = {
  work: 'address-feedback',
  number: 609,
  title: 'Store the file hashes',
} as const
const SETTINGS = {
  model: 'opencode-go/kimi-k3',
  observerModel: 'openai/gpt-6-luna',
  thinking: 'high',
} as const

class RefusedCommandError extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'RefusedCommandError'
  }
}

function renderDialog(
  props: Partial<StartRunDialogProps> = {},
  prepare: (client: LocalFactoryClient) => void = () => undefined,
) {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  vi.spyOn(client, 'listModels').mockResolvedValue([
    'openai/gpt-6-luna',
    'opencode-go/glm-5.3',
    'opencode-go/kimi-k3',
  ])
  const startRun = vi.spyOn(client, 'startRun').mockResolvedValue({})
  prepare(client)
  const onClose = vi.fn<StartRunDialogProps['onClose']>()
  const onStarted = vi.fn<StartRunDialogProps['onStarted']>()
  render(
    <FactoryClientProvider client={client}>
      <StartRunDialog
        run={TICKET}
        settings={SETTINGS}
        onClose={onClose}
        onStarted={onStarted}
        {...props}
      />
    </FactoryClientProvider>,
  )
  return { startRun, onClose, onStarted }
}

async function groupOfModels(provider: string): Promise<HTMLElement> {
  return screen.findByRole('region', { name: provider })
}

describe('StartRunDialog', () => {
  beforeEach(() => {
    globalThis.localStorage.clear()
  })

  it('starts with the settings of the last run and both approvals', async () => {
    const user = userEvent.setup()
    const { startRun, onStarted } = renderDialog()

    await user.click(screen.getByRole('button', { name: 'Implement' }))

    expect(startRun).toHaveBeenCalledWith({
      work: 'build-issue',
      number: 511,
      settings: SETTINGS,
      approvals: { plan: true, fixes: true },
    })
    expect(onStarted).toHaveBeenCalledWith(undefined)
  })

  it('starts with the chosen model, thinking and approval', async () => {
    const user = userEvent.setup()
    const { startRun } = renderDialog()

    await user.click(screen.getByRole('button', { name: 'Model kimi-k3' }))
    await user.click(
      within(await groupOfModels('opencode go')).getByRole('button', { name: 'glm-5.3' }),
    )
    await user.click(screen.getByRole('button', { name: 'LOW' }))
    await user.click(
      screen.getByRole('checkbox', { name: 'When the plan is written, before any code' }),
    )
    await user.click(screen.getByRole('button', { name: 'Implement' }))

    expect(startRun).toHaveBeenCalledWith({
      work: 'build-issue',
      number: 511,
      settings: { ...SETTINGS, model: 'opencode-go/glm-5.3', thinking: 'low' },
      approvals: { plan: false, fixes: true },
    })
  })

  it('can not start before a model is chosen', () => {
    renderDialog({ settings: undefined })

    expect(screen.getByRole('button', { name: 'Model Choose a model' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Implement' })).toBeDisabled()
  })

  it('says what the agent does with the review comments before anything else', async () => {
    const user = userEvent.setup()
    const { startRun } = renderDialog({ run: REVIEW_COMMENTS })
    const dialog = screen.getByRole('dialog', {
      name: 'Fix the review comments on pull request #609',
    })

    expect(dialog).toHaveTextContent(/An agent reads every open comment on the pull request/u)
    expect(
      within(dialog).getByRole('checkbox', { name: 'Before the agent changes the code' }),
    ).toBeChecked()

    await user.click(within(dialog).getByRole('button', { name: 'Fix the comments' }))

    expect(startRun).toHaveBeenCalledWith({
      work: 'address-feedback',
      number: 609,
      settings: SETTINGS,
      approvals: { plan: true, fixes: true },
    })
  })

  it('hides the models of a fix until the person opens them', async () => {
    const user = userEvent.setup()
    renderDialog({ run: REVIEW_COMMENTS })

    expect(screen.queryByRole('button', { name: 'Model kimi-k3' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Model settings' }))

    expect(screen.getByRole('button', { name: 'Model kimi-k3' })).toBeInTheDocument()
  })

  it('shows the models of a fix right away when nobody chose one before', () => {
    renderDialog({ run: REVIEW_COMMENTS, settings: undefined })

    expect(screen.getByRole('button', { name: 'Model Choose a model' })).toBeInTheDocument()
  })

  it.each([
    {
      failedTry: { folder: '.factory/worktrees/issue-511', pullRequest: 540 },
      sentences: [
        'The agents start from the beginning, on a new branch.',
        'The work of the failed attempt stays on this computer, in .factory/worktrees/issue-511.',
        'Pull request #540 stays open until you close it.',
      ],
    },
    {
      failedTry: { folder: undefined, pullRequest: undefined },
      sentences: ['The agents start from the beginning, on a new branch.'],
    },
  ])('says what happens to the work of $failedTry', ({ failedTry, sentences }) => {
    renderDialog({ run: { ...TICKET, failedTry } })

    const dialog = screen.getByRole('dialog', {
      name: 'Restart the implementation of issue #511',
    })
    expect(
      within(dialog)
        .getAllByText(/^(?:The agents start|The work of|Pull request #)/u)
        .map((sentence) => sentence.textContent),
    ).toStrictEqual(sentences)
    expect(within(dialog).getByRole('button', { name: 'Restart implementation' })).toBeEnabled()
  })

  it('shows why the ticket is not ready', () => {
    renderDialog({
      run: {
        ...TICKET,
        warning: { title: 'This ticket is blocked', message: '#510 has to be finished first.' },
      },
    })

    expect(screen.getByText('#510 has to be finished first.')).toBeInTheDocument()
  })

  it('links to the epic while its plan is not on the main branch', async () => {
    renderDialog({ run: { ...TICKET, epicSlug: 'role-check-incremental-cache' } })

    expect(await screen.findByRole('link', { name: 'Open the epic' })).toHaveAttribute(
      'href',
      '/epics/role-check-incremental-cache',
    )
  })

  it('shows why the factory refused the run', async () => {
    const user = userEvent.setup()
    const refusal = 'Another factory command already works on 511.'
    const { onStarted } = renderDialog({}, (client) => {
      vi.spyOn(client, 'startRun').mockRejectedValue(new RefusedCommandError(refusal))
    })

    await user.click(screen.getByRole('button', { name: 'Implement' }))

    expect(await screen.findByText(refusal)).toBeInTheDocument()
    expect(onStarted).not.toHaveBeenCalled()
  })

  describe('the list of models', () => {
    it('shows a starred model under Favourites and remembers it', async () => {
      const user = userEvent.setup()
      renderDialog()
      await user.click(screen.getByRole('button', { name: 'Model kimi-k3' }))

      await user.click(await screen.findByRole('button', { name: 'Favourite glm-5.3' }))

      const favourites = within(await groupOfModels('Favourites'))
      expect(favourites.getByRole('button', { name: 'glm-5.3' })).toBeInTheDocument()
      expect(globalThis.localStorage.getItem('software-factory:favourite-models')).toBe(
        'opencode-go/glm-5.3',
      )
    })

    it('moves a favourite back to its provider after a second click on its star', async () => {
      const user = userEvent.setup()
      globalThis.localStorage.setItem('software-factory:favourite-models', 'opencode-go/glm-5.3')
      renderDialog()
      await user.click(screen.getByRole('button', { name: 'Model kimi-k3' }))

      await user.click(await screen.findByRole('button', { name: 'Favourite glm-5.3' }))

      expect(screen.queryByRole('region', { name: 'Favourites' })).not.toBeInTheDocument()
    })

    it('closes with Escape while the dialog stays open', async () => {
      const user = userEvent.setup()
      const { onClose } = renderDialog()
      await user.click(screen.getByRole('button', { name: 'Model kimi-k3' }))
      await groupOfModels('opencode go')

      await user.keyboard('{Escape}')

      expect(screen.queryByRole('region', { name: 'opencode go' })).not.toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
    })

    it('closes after a click next to it', async () => {
      const user = userEvent.setup()
      renderDialog()
      await user.click(screen.getByRole('button', { name: 'Model kimi-k3' }))
      await groupOfModels('opencode go')

      await user.click(screen.getByText('Thinking'))

      expect(screen.queryByRole('region', { name: 'opencode go' })).not.toBeInTheDocument()
    })

    it('shows why the models did not load', async () => {
      const user = userEvent.setup()
      renderDialog({}, (client) => {
        vi.spyOn(client, 'listModels').mockRejectedValue(new RefusedCommandError('No key works.'))
      })

      await user.click(screen.getByRole('button', { name: 'Model kimi-k3' }))

      expect(await screen.findByText('No key works.')).toBeInTheDocument()
    })
  })
})
