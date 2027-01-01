import { useState, type ReactElement, type SyntheticEvent } from 'react'
import {
  Button,
  ErrorNotice,
  FormField,
  Modal,
  ModalActions,
  TextArea,
  TextInput,
} from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'

/** @riviere-role ui-component */
export interface NewEpicDialogProps {
  readonly onClose: () => void
  readonly onCreated: (epicSlug: string) => void
}

/** @riviere-role ui-component */
export function NewEpicDialog({ onClose, onCreated }: Readonly<NewEpicDialogProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)

  async function create(): Promise<void> {
    const trimmedTitle = title.trim()
    const trimmedSummary = summary.trim()
    if (trimmedTitle.length === 0 || trimmedSummary.length === 0) {
      setRefusal('Write a title and a summary first.')
      return
    }
    setSubmitting(true)
    setRefusal(undefined)
    try {
      const created = await client.createEpic({ title: trimmedTitle, summary: trimmedSummary })
      onCreated(created.slug)
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : 'The factory gave no reason.')
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
      title="New epic"
      description="The agent starts with questions about the problem that the epic solves."
    >
      <form
        onSubmit={(event: SyntheticEvent) => {
          event.preventDefault()
          void create()
        }}
        className="space-y-5"
      >
        <FormField id="new-epic-title" label="Title">
          <TextInput
            id="new-epic-title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
            }}
            placeholder="Faster checks on a pull request"
          />
        </FormField>
        <FormField
          id="new-epic-summary"
          label="Summary"
          hint="One or two sentences about what gets better, and for whom."
        >
          <TextArea
            id="new-epic-summary"
            aria-describedby="new-epic-summary-hint"
            rows={4}
            value={summary}
            onChange={(event) => {
              setSummary(event.target.value)
            }}
          />
        </FormField>
        <ModalActions
          problem={
            refusal === undefined ? undefined : (
              <ErrorNotice title="The epic was not created" message={refusal} />
            )
          }
        >
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create the epic'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  )
}
