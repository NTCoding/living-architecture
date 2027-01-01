import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AgentSyncControl } from './index'

describe('AgentSyncControl', () => {
  it('sends the edits of the person to the agent', async () => {
    const user = userEvent.setup()
    const onNotify = vi.fn()
    render(<AgentSyncControl state="desynced" onNotify={onNotify} />)

    await user.click(screen.getByRole('button', { name: 'Send my edits to the agent' }))

    expect(onNotify).toHaveBeenCalledTimes(1)
  })

  it('says that the agent reads the edits', () => {
    render(<AgentSyncControl state="notified" onNotify={vi.fn()} />)

    expect(screen.getByText('The agent is reading your edits')).toBeVisible()
  })

  it('says that the edits wait while no agent can read them', () => {
    render(<AgentSyncControl state="waiting-for-agent" onNotify={vi.fn()} />)

    expect(screen.getByText('Your edits wait for an agent')).toBeVisible()
  })

  it('shows nothing while the agent knows every edit', () => {
    const view = render(<AgentSyncControl state="synced" onNotify={vi.fn()} />)

    expect(view.container).toBeEmptyDOMElement()
  })
})
