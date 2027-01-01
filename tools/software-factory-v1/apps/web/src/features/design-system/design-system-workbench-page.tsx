import { useState, type ReactElement } from 'react'
import {
  BoardColumn,
  Button,
  CadCard,
  CrystallisingSheet,
  DataTable,
  DetailList,
  DocumentSheet,
  EmptyState,
  ErrorNotice,
  FormField,
  MarkdownText,
  Modal,
  Page,
  Panel,
  ProgressBar,
  SegmentedControl,
  StatusSignal,
  TextArea,
  TextInput,
  WorkingIndicator,
} from '../../design-system/primitives'

const TABLE_COLUMNS = [
  { id: 'name', label: 'Name' },
  { id: 'state', label: 'State' },
  { id: 'time', label: 'Time', numeric: true },
]

function Controls(): ReactElement {
  const [view, setView] = useState<'list' | 'board'>('list')
  return (
    <Panel>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <SegmentedControl
            ariaLabel="View"
            value={view}
            onValueChange={setView}
            options={[
              { value: 'list', label: 'List' },
              { value: 'board', label: 'Board' },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusSignal label="Not started" />
          <StatusSignal tone="cobalt" label="Working" />
          <StatusSignal tone="teal" label="Finished" />
          <StatusSignal tone="amber" label="Waiting for you" />
          <StatusSignal tone="crimson" label="Failed" />
          <WorkingIndicator label="Working" />
        </div>
        <FormField id="sample-title" label="Title" hint="A few words are enough.">
          <TextInput id="sample-title" placeholder="Show the tickets that wait" />
        </FormField>
        <FormField id="sample-summary" label="Summary">
          <TextArea id="sample-summary" rows={3} />
        </FormField>
      </div>
    </Panel>
  )
}

/** @riviere-role ui-page */
export function DesignSystemWorkbenchPage(): ReactElement {
  const [modalOpen, setModalOpen] = useState(false)
  return (
    <Page
      title="Design system"
      description="Every part that the pages of the factory are made of."
      actions={
        <Button
          variant="primary"
          onClick={() => {
            setModalOpen(true)
          }}
        >
          Open a dialog
        </Button>
      }
      details={
        <DetailList
          items={[
            { label: 'Smallest text', value: '13 px' },
            { label: 'Body text', value: '14 px' },
          ]}
        />
      }
    >
      <Controls />
      <div className="grid gap-5 lg:grid-cols-2">
        <BoardColumn title="Column with a card" emptyText="Nothing here">
          <CadCard
            code="EP-1"
            title="Filters for the graph"
            onClick={() => undefined}
            statusLabel="Ready for your review"
            statusTone="amber"
            summary="People can hide the domains they don't need."
          >
            <ProgressBar label="Stages approved" count="3 of 7" done={3} total={7} />
          </CadCard>
        </BoardColumn>
        <BoardColumn title="Empty column" emptyText="Nothing here">
          {[]}
        </BoardColumn>
      </div>
      <DataTable
        title="Table"
        note="1 of 2 finished"
        columns={TABLE_COLUMNS}
        rows={[
          {
            key: 'first',
            cells: {
              name: 'First row',
              state: <StatusSignal tone="teal" label="Finished" />,
              time: '4m',
            },
          },
          {
            key: 'second',
            cells: {
              name: 'Second row',
              state: <StatusSignal tone="cobalt" label="Working" />,
              time: '12m',
            },
          },
        ]}
      />
      <ErrorNotice
        severity="warning"
        title="The factory can’t read GitHub"
        message="The factory tries again in a minute."
      />
      <DocumentSheet title="A document" status={<StatusSignal tone="amber" label="Draft" />}>
        <MarkdownText
          markdown={
            '## Goal\n\nPeople find the domain they need.\n\n1. Open the graph.\n2. Use a **filter**.'
          }
        />
      </DocumentSheet>
      <CrystallisingSheet
        heading="A document that the agent writes"
        message="The agent is writing the draft"
        sectionTitles={['Goal']}
      />
      <EmptyState title="Nothing here yet" description="This is what an empty page looks like." />
      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="A dialog"
        description="It asks one thing."
      >
        <div className="flex justify-end">
          <Button
            onClick={() => {
              setModalOpen(false)
            }}
          >
            Close
          </Button>
        </div>
      </Modal>
    </Page>
  )
}
