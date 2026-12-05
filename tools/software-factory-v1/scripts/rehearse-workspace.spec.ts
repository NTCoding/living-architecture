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

  it('names the status when the API did not answer with the epic', () => {
    expect(() => epicWorkspaceIn(EPIC_SLUG, 404, '{"error":"no such epic"}')).toThrow(
      UnreadableApiAnswer,
    )
    expect(() => epicWorkspaceIn(EPIC_SLUG, 404, '{"error":"no such epic"}')).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me answered 404: {"error":"no such epic"}',
    )
  })

  it('names what answered when the body is not JSON', () => {
    expect(() => epicWorkspaceIn(EPIC_SLUG, 200, '<html>')).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me answered with something that is not JSON: <html>',
    )
  })

  it('names the member the answer is missing', () => {
    const withoutThreads = JSON.stringify({ epic: EPIC, documents: [], questions: [] })

    expect(() => epicWorkspaceIn(EPIC_SLUG, 200, withoutThreads)).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me holds no threads, so no row can read it.',
    )
  })

  it('names the member the page answered in the wrong shape', () => {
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

  it('names the member that is not a list', () => {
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

  it('refuses an answer that is a list rather than the workspace object', () => {
    expect(() => epicWorkspaceIn(EPIC_SLUG, 200, '[]')).toThrow(
      'GET /api/epics/the-queue-that-names-what-waits-on-me is not the JSON object the page answers with.',
    )
  })
})

describe('createdEpicIn', () => {
  it('reads the epic the API created', () => {
    const created = createdEpicIn(200, JSON.stringify(EPIC))

    expect(created).toStrictEqual({ created: true, epic: EPIC })
  })

  it('says nothing was created when the API answered with a refusal', () => {
    const created = createdEpicIn(409, '{"error":"that epic is already there"}')

    expect(created).toStrictEqual({
      created: false,
      status: 409,
      text: '{"error":"that epic is already there"}',
    })
  })
})

describe('milestoneTicketGroupsIn', () => {
  it('reads the ticket numbers of every deliverable that has one', () => {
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

  it('reads no groups when the run listed no milestones', () => {
    expect(milestoneTicketGroupsIn('GET tickets', { milestones: [] })).toStrictEqual([])
  })

  it('reads no groups when the answer held nothing at all', () => {
    expect(milestoneTicketGroupsIn('GET tickets', undefined)).toStrictEqual([])
  })
})

describe('answerFileNamedIn', () => {
  it('reads the answer file a prompt printed', () => {
    const printed = ['Answer file: /planning/epic/.agent-answer.json', ''].join('\n')

    expect(answerFileNamedIn(printed)).toBe('/planning/epic/.agent-answer.json')
  })

  it('reads nothing when the command printed no answer file', () => {
    expect(answerFileNamedIn('')).toBeUndefined()
    expect(answerFileNamedIn('the answer was taken')).toBeUndefined()
  })
})

describe('refusedAnswerFileIn', () => {
  it('reads the answer file a refusal named and that is still there', () => {
    const printed = `The answer in ${path.join(PLANNING_DIRECTORY, '.agent-answer.json')} is JSON, and a draft is the document itself as markdown.`

    expect(refusedAnswerFileIn(printed, stillThere)).toBe(
      path.join(PLANNING_DIRECTORY, '.agent-answer.json'),
    )
  })

  it('reads nothing when the file the refusal named is gone', () => {
    const printed = `The answer in ${path.join(PLANNING_DIRECTORY, '.agent-answer.json')} is JSON.`

    expect(refusedAnswerFileIn(printed, notThere)).toBeUndefined()
  })

  it('reads a file name the sentence goes on after', () => {
    const printed = `The answer in ${path.join(PLANNING_DIRECTORY, '.agent-answer.md')} is not a draft.`

    expect(refusedAnswerFileIn(printed, stillThere)).toBe(
      path.join(PLANNING_DIRECTORY, '.agent-answer.md'),
    )
  })

  it('reads nothing when no answer file was named', () => {
    expect(refusedAnswerFileIn('nothing to see', stillThere)).toBeUndefined()
  })
})

describe('firstLineOf', () => {
  it('reads the first line that is not blank', () => {
    expect(firstLineOf('\n\n  You are the planning agent.  \nsecond')).toBe(
      'You are the planning agent.',
    )
  })

  it('reads nothing when there is nothing but blank lines', () => {
    expect(firstLineOf('  \n\t\n')).toBe('')
  })
})

describe('a thread the page answers with', () => {
  it('keeps the messages the agent and the person wrote', () => {
    const workspace = epicWorkspaceIn(EPIC_SLUG, 200, WORKSPACE_ANSWER)

    expect(workspace.threads[0]).toStrictEqual(THREAD)
  })
})
