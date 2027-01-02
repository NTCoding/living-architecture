import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EPIC,
  EPIC_SLUG,
  MILESTONE_TICKETS_ANSWER,
  QUESTIONS,
  THREAD,
  WORKSPACE_ANSWER,
} from './rehearse-fixtures'
import {
  answerFileNamedIn,
  createdEpicIn,
  epicWorkspaceIn,
  firstLineOf,
  milestoneTicketGroupsIn,
  refusedAnswerFileIn,
  UnreadableApiAnswer,
} from './rehearse-workspace'

const PLANNING_DIRECTORY = path.join(tmpdir(), 'factory-preflight', 'planning', 'epic')

const notThere = (): boolean => false
const stillThere = (): boolean => true

describe('epicWorkspaceIn', () => {
  it('reads the epic, its documents, its threads and its question rounds from the answer', () => {
    const workspace = epicWorkspaceIn(EPIC_SLUG, 200, WORKSPACE_ANSWER)

    expect(workspace.epic).toStrictEqual(EPIC)
    expect(workspace.documents.map((document) => document.docType)).toStrictEqual([
      'problem-definition',
    ])
    expect(workspace.threads.map((thread) => thread.id)).toStrictEqual(['T-1'])
    expect(workspace.questions).toStrictEqual([QUESTIONS])
  })

  it('reads the messages of the agent and the person in a thread', () => {
    const workspace = epicWorkspaceIn(EPIC_SLUG, 200, WORKSPACE_ANSWER)

    expect(workspace.threads[0]).toStrictEqual(THREAD)
  })

  it('throws UnreadableApiAnswer when the API answers 404', () => {
    expect(() => epicWorkspaceIn(EPIC_SLUG, 404, '{"error":"no such epic"}')).toThrow(
      UnreadableApiAnswer,
    )
  })

  it('states the status and the body of an answer that is not 200', () => {
    expect(() => epicWorkspaceIn(EPIC_SLUG, 404, '{"error":"no such epic"}')).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me answered 404: {"error":"no such epic"}',
    )
  })

  it('quotes a body that is not JSON', () => {
    expect(() => epicWorkspaceIn(EPIC_SLUG, 200, '<html>')).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me answered with something that is not JSON: <html>',
    )
  })

  it('states that an answer without threads has no threads', () => {
    const withoutThreads = JSON.stringify({ epic: EPIC, documents: [], questions: [] })

    expect(() => epicWorkspaceIn(EPIC_SLUG, 200, withoutThreads)).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me holds no threads, so no row can read it.',
    )
  })

  it('states that a thread has the wrong shape', () => {
    const wrongThread = JSON.stringify({
      epic: EPIC,
      documents: [],
      threads: [{ id: 'T-1' }],
      questions: [],
    })

    expect(() => epicWorkspaceIn(EPIC_SLUG, 200, wrongThread)).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me answered comment thread as:',
    )
  })

  it('states that the documents are not a list', () => {
    const documentsNotAList = JSON.stringify({
      epic: EPIC,
      documents: {},
      threads: [],
      questions: [],
    })

    expect(() => epicWorkspaceIn(EPIC_SLUG, 200, documentsNotAList)).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me holds documents as something other than a list.',
    )
  })

  it('states that a list is not the JSON object of the workspace', () => {
    expect(() => epicWorkspaceIn(EPIC_SLUG, 200, '[]')).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me is not the JSON object the page answers with.',
    )
  })
})

describe('createdEpicIn', () => {
  it('returns the epic the API created', () => {
    const created = createdEpicIn(200, JSON.stringify(EPIC))

    expect(created).toStrictEqual({ created: true, epic: EPIC })
  })

  it('returns the status and the body when the API refuses the epic', () => {
    const created = createdEpicIn(409, '{"error":"that epic is already there"}')

    expect(created).toStrictEqual({
      created: false,
      status: 409,
      text: '{"error":"that epic is already there"}',
    })
  })
})

describe('milestoneTicketGroupsIn', () => {
  it('returns the ticket number of every deliverable that has one', () => {
    const groups = milestoneTicketGroupsIn('GET tickets', JSON.parse(MILESTONE_TICKETS_ANSWER))

    expect(groups.map((group) => group.code)).toStrictEqual(['M1'])
    expect(
      groups.flatMap((group) =>
        group.deliverables.flatMap((deliverable) =>
          deliverable.ticketNumber === undefined ? [] : [deliverable.ticketNumber],
        ),
      ),
    ).toStrictEqual([431])
  })

  it('returns no groups for an answer without milestones', () => {
    expect(milestoneTicketGroupsIn('GET tickets', { milestones: [] })).toStrictEqual([])
  })

  it('returns no groups for an undefined answer', () => {
    expect(milestoneTicketGroupsIn('GET tickets', undefined)).toStrictEqual([])
  })
})

describe('answerFileNamedIn', () => {
  it('returns the answer file the command printed', () => {
    const printed = ['Answer file: /planning/epic/.agent-answer.json', ''].join('\n')

    expect(answerFileNamedIn(printed)).toBe('/planning/epic/.agent-answer.json')
  })

  it('returns undefined when the command printed no answer file', () => {
    expect(answerFileNamedIn('')).toBeUndefined()
    expect(answerFileNamedIn('the answer was taken')).toBeUndefined()
  })
})

describe('refusedAnswerFileIn', () => {
  it('returns the answer file in the refusal when the file still exists', () => {
    const printed = `The answer in ${path.join(PLANNING_DIRECTORY, '.agent-answer.json')} is JSON, and a draft is the document itself as markdown.`

    expect(refusedAnswerFileIn(printed, stillThere)).toBe(
      path.join(PLANNING_DIRECTORY, '.agent-answer.json'),
    )
  })

  it('returns undefined when the file in the refusal no longer exists', () => {
    const printed = `The answer in ${path.join(PLANNING_DIRECTORY, '.agent-answer.json')} is JSON.`

    expect(refusedAnswerFileIn(printed, notThere)).toBeUndefined()
  })

  it('returns a .md answer file that is in the middle of a sentence', () => {
    const printed = `The answer in ${path.join(PLANNING_DIRECTORY, '.agent-answer.md')} is not a draft.`

    expect(refusedAnswerFileIn(printed, stillThere)).toBe(
      path.join(PLANNING_DIRECTORY, '.agent-answer.md'),
    )
  })

  it('returns undefined for a refusal without an answer file', () => {
    expect(refusedAnswerFileIn('nothing to see', stillThere)).toBeUndefined()
  })
})

describe('firstLineOf', () => {
  it('returns the first line that is not blank without its spaces', () => {
    expect(firstLineOf('\n\n  You are the planning agent.  \nsecond')).toBe(
      'You are the planning agent.',
    )
  })

  it('returns an empty string when every line is blank', () => {
    expect(firstLineOf('  \n\t\n')).toBe('')
  })
})
