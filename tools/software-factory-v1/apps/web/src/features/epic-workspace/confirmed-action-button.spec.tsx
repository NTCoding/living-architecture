import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmedActionButton } from './confirmed-action-button'

function renderButton(busy = false): ReturnType<typeof vi.fn> {
  const onConfirm = vi.fn()
  render(
    <ConfirmedActionButton
      label="Reopen this stage"
      question="Reopen “PRD”?"
      consequence="You then approve this stage again."
      confirmLabel="Reopen"
      busy={busy}
      onConfirm={onConfirm}
    />,
  )
  return onConfirm
}

async function askFirst(): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole('button', { name: 'Reopen this stage' }))
  return screen.getByRole('dialog', { name: 'Reopen “PRD”?' })
}

describe('ConfirmedActionButton', () => {
  it('explains what happens before it does anything', async () => {
    const onConfirm = renderButton()

    expect(await askFirst()).toHaveTextContent('You then approve this stage again.')
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('does the action once the person confirms it', async () => {
    const onConfirm = renderButton()
    const dialog = await askFirst()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Reopen' }))

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(dialog).not.toBeInTheDocument()
  })

  it.each(['Cancel', 'Close'])('does nothing when the person presses %s', async (name) => {
    const onConfirm = renderButton()
    const dialog = await askFirst()

    await userEvent.click(within(dialog).getByRole('button', { name }))

    expect(onConfirm).not.toHaveBeenCalled()
    expect(dialog).not.toBeInTheDocument()
  })

  it('is disabled while another action runs', () => {
    renderButton(true)

    expect(screen.getByRole('button', { name: 'Reopen this stage' })).toBeDisabled()
  })
})
