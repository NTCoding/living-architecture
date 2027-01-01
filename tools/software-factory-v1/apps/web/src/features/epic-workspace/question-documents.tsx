import type { PlanningQuestionDocument } from '@software-factory/planning-published-language'
import { useState, type ReactElement } from 'react'
import { Button, MarkdownText, Modal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface QuestionDocumentsProps {
  readonly documents: readonly PlanningQuestionDocument[]
}

/**
 * @riviere-role ui-component
 * What the person reads before they answer a question. Each document opens on top of the page, so an
 * answer that is half written stays as it is.
 */
export function QuestionDocuments({ documents }: Readonly<QuestionDocumentsProps>): ReactElement {
  const [opened, setOpened] = useState<PlanningQuestionDocument | undefined>(undefined)
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2">
      <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
        Read before you answer:
      </span>
      {documents.map((document) => (
        <Button
          key={document.title}
          size="sm"
          onClick={() => {
            setOpened(document)
          }}
        >
          {document.title}
        </Button>
      ))}
      {opened === undefined ? null : (
        <Modal
          open
          size="wide"
          title={opened.title}
          onOpenChange={() => {
            setOpened(undefined)
          }}
        >
          <MarkdownText markdown={opened.markdown} />
        </Modal>
      )}
    </div>
  )
}
