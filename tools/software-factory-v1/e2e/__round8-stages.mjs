import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const OUT = process.argv[2]
if (OUT === undefined) {
  throw new Error('Usage: node __round8-stages.mjs <output-directory>')
}
mkdirSync(OUT, { recursive: true })
const URL = 'http://127.0.0.1:4848'
const EPIC_TITLE = `Waiting On Me Queue ${String(Date.now()).slice(-5)}`
const EPIC_SUMMARY =
  'A queue that names the one epic waiting on the maintainer, so a morning does not start with reading every epic.'

// Every stage that asks a questionnaire asks the same two rounds: four fixed questions, then two
// follow-ups the agent reads off the first answers. The answers below are the person's, typed into
// the page, so both rounds and the draft that follows are written from them. Every stage also says
// what the block above its four questions shows, because stage 1 is the only one with no block:
// there is no document before it for the agent to make a first attempt from.
// Every answer holds a sentence with a comma, because the agent only offers a shorter wording for a
// sentence it can split at one, and each stage has to end with that proposal in the margin.
const QUESTIONNAIRE_STAGES = [
  {
    ordinal: 1,
    firstAttemptSummary:
      'There is no first attempt block above them, because stage 1 is the first stage and the agent has no earlier document to read.',
    answers: [
      'The maintainer who runs this repository alone, and today they scroll every epic to find the one waiting on them.',
      'Nothing says which epic is waiting on me, so I open every epic to find out.',
      'Every morning, and again at night once the agents have run.',
      'Half a day of reading epics, at least, goes before any real work starts.',
    ],
    followUpAnswers: [
      'The maintainer signs off, and nobody else can.',
      'The epic waits another day, and the queue behind it grows.',
    ],
  },
  {
    ordinal: 2,
    firstAttemptSummary:
      'The agent’s first attempt above them quotes a phrase of the problem definition and offers three options it would try, one line each.',
    answers: [
      'Either a badge on the board or a panel in the workspace, and only the panel can say what the epic wants from me.',
      'It cannot ask me to keep a second board up to date, or I will stop using it.',
      'A list I kept in a text file every day, and it drifted out of date by Friday.',
      'Feasibility, because every option here leans on a state nothing writes yet.',
    ],
    followUpAnswers: [
      'The badge on the board, because it shows nothing I cannot read off the epic.',
      'The list I kept by hand, which stayed right for a week.',
    ],
  },
  {
    ordinal: 3,
    firstAttemptSummary:
      'The agent’s first attempt above them quotes a phrase of the solution exploration and offers one outcome and one scope, one line each.',
    answers: [
      'I can name the epic that is waiting on me without opening it, and nothing else changes.',
      'Running epics stay out of it, and they stay out until the queue itself works.',
      'The maintainer uses it first, and a reader who only wants history never has to.',
      'The board names one waiting epic, and it agrees with the list I kept by hand.',
    ],
    followUpAnswers: [
      'I open the board on Monday, and the epic is named without being opened.',
      'An epic would have to have a running state, and that state would have to be worth showing.',
    ],
  },
  {
    ordinal: 4,
    firstAttemptSummary:
      'The agent’s first attempt above them quotes a phrase of the PRD and says where it would put the change and which boundary that crosses, one line each.',
    answers: [
      "It stays inside the planning board's subdomain, and it reads the epic records the board already loads.",
      'When it fails, the board looks exactly as it does today, and no badge appears.',
      'The planning subdomain owns the waiting state, and only a stage transition writes it.',
      'The code should make it obvious which stage the epic is waiting at, and nothing else.',
    ],
    followUpAnswers: [
      "Only the epic record crosses it, and only into the board's query.",
      'Yes, and reloading the board is the retry.',
    ],
  },
  {
    ordinal: 5,
    firstAttemptSummary:
      'The agent’s first attempt above them quotes a phrase of the architecture and names the first slice it would give you.',
    answers: [
      'I use the badge on the board first, before anything else shows it.',
      'I open it every morning, and what I find goes on the epic itself.',
      'A badge that is wrong once stops me trusting it, so it needs a test before I use it.',
      'Two mornings where the badge disagrees with my list, and I know it is not ready.',
    ],
    followUpAnswers: [
      'I read it at the start of the day, and I check it against the list.',
      'A test that compares the badge with the list, before the first use.',
    ],
  },
  {
    ordinal: 6,
    firstAttemptSummary:
      'The agent’s first attempt above them quotes a phrase of the dogfooding and plans two milestones, M1 and M2.',
    draftCaption:
      'The delivery plan the agent wrote from the answers: two milestones, each with the deliverables the answers name and the acceptance criteria they state, with its proposal open beside it.',
    answers: [
      'Two milestones, one that shows the waiting epic and one that lets me answer it from the board.',
      'The badge agrees with the list I kept by hand, for a week of mornings.',
      'The badge on the board, before anything that answers an epic from it.',
      'Answering from the board goes first, and the badge stays.',
    ],
    followUpAnswers: [
      'The one that shows the waiting epic, because the board can show it alone.',
      'By comparing the badge with the list, every morning for a week.',
    ],
  },
]

for (const spec of QUESTIONNAIRE_STAGES) {
  const answersWithoutComma = [...spec.answers, ...spec.followUpAnswers].filter(
    (answer) => !answer.includes(','),
  )
  if (answersWithoutComma.length > 0) {
    throw new Error(
      `Stage ${String(spec.ordinal)} types an answer the agent cannot split, so it would propose no wording: ${answersWithoutComma.join(' | ')}`,
    )
  }
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const consoleErrors = []
const failedRequests = []
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text())
})
page.on('pageerror', (error) => {
  consoleErrors.push(error.message)
})
page.on('requestfailed', (request) => {
  failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`)
})
page.on('response', (response) => {
  if (response.status() >= 400)
    failedRequests.push(`${String(response.status())} ${response.url()}`)
})

const stepsTaken = new Map()
const captures = []

function log(message) {
  console.log(`[walk] ${message}`)
}

async function stripLine() {
  return page.evaluate(() => (document.body.innerText.match(/STAGE \d+ OF \d+[^\n]*/u) ?? [''])[0])
}

async function waitForText(pattern, timeout) {
  await page.waitForFunction(
    ([source, flags]) => new RegExp(source, flags).test(document.body.innerText),
    [pattern.source, pattern.flags],
    { timeout },
  )
}

async function waitForNoText(pattern, timeout) {
  await page.waitForFunction(
    ([source, flags]) => !new RegExp(source, flags).test(document.body.innerText),
    [pattern.source, pattern.flags],
    { timeout },
  )
}

async function waitForWorking(timeout) {
  try {
    await waitForText(/THE AGENT IS WORKING/u, timeout)
    return true
  } catch {
    log('the working indicator was not up in time')
    return false
  }
}

async function waitForApproveEnabled() {
  await page.waitForFunction(
    () => {
      const button = [...document.querySelectorAll('button')].find(
        (candidate) => candidate.innerText.trim() === 'APPROVE',
      )
      return button !== undefined && !button.disabled
    },
    null,
    { timeout: 30000 },
  )
}

/**
 * Every capture is the window as it opens: whole 1440x900 viewport, page scrolled to the top, no
 * crop. The png is the untouched frame and the jpeg is the same frame for reading.
 */
async function shot(stageOrdinal, slug, caption) {
  await page.evaluate(() => {
    window.scrollTo(0, 0)
    for (const element of document.querySelectorAll('[data-workspace-row] *')) {
      if (element instanceof HTMLElement && element.scrollTop > 0) element.scrollTop = 0
    }
  })
  await page.waitForTimeout(120)
  const step = (stepsTaken.get(stageOrdinal) ?? 0) + 1
  stepsTaken.set(stageOrdinal, step)
  const file = `stage-${String(stageOrdinal).padStart(2, '0')}-${String(step)}-${slug}`
  await page.screenshot({ path: `${OUT}/${file}.png`, type: 'png' })
  await page.screenshot({ path: `${OUT}/${file}.jpg`, type: 'jpeg', quality: 92 })
  const strip = await stripLine()
  captures.push({ stageOrdinal, file, strip, caption })
  console.log(`${file} | ${strip} | ${caption}`)
}

async function captureRoundOne(spec) {
  const stageOrdinal = spec.ordinal
  await waitForText(/QUESTIONS ·/u, 60000)
  await page.waitForTimeout(250)
  await shot(
    stageOrdinal,
    '4-questions-unanswered',
    `The stage opens on its four fixed questions, none answered, with PREPARING in the strip. ${spec.firstAttemptSummary}`,
  )
  const boxes = page.getByRole('textbox')
  for (let index = 0; index < 2; index += 1) {
    await boxes.nth(index).fill(spec.answers[index])
    await page.waitForTimeout(120)
  }
  await shot(
    stageOrdinal,
    'two-answers-typed',
    `Two of the four answers are typed. ${spec.firstAttemptSummary}`,
  )
  for (let index = 2; index < 4; index += 1) {
    await boxes.nth(index).fill(spec.answers[index])
    await page.waitForTimeout(120)
  }
  await page.waitForTimeout(250)
  await shot(
    stageOrdinal,
    'four-answers-send-enabled',
    `All four answers are typed, so Send the answers is enabled. ${spec.firstAttemptSummary}`,
  )
  await page.getByRole('button', { name: 'Send the answers' }).click()
  await waitForNoText(/QUESTIONS ·/u, 30000)
}

async function capturePreparingRoundTwo(stageOrdinal) {
  if (!(await waitForWorking(15000))) {
    return
  }
  await page.waitForTimeout(150)
  await shot(
    stageOrdinal,
    'agent-preparing-round-2',
    'Round 1 is sent and the agent is preparing the follow-ups.',
  )
}

async function captureRoundTwo(spec) {
  const stageOrdinal = spec.ordinal
  await waitForText(/more answers before it writes the draft/iu, 40000)
  await page.waitForTimeout(300)
  await shot(
    stageOrdinal,
    'two-follow-up-questions',
    'Round 2: the two follow-ups, each quoting an answer, with round 1 collapsed above them.',
  )
  const roundOneRow = page.getByRole('button', { name: /round 1 ·/iu })
  await roundOneRow.click()
  await page.waitForTimeout(300)
  await shot(
    stageOrdinal,
    'round-1-opened-with-its-answers',
    'Round 1 opened above the follow-ups, showing the four answers that were sent.',
  )
  await roundOneRow.click()
  await page.waitForTimeout(250)
  const boxes = page.getByRole('textbox')
  for (let index = 0; index < spec.followUpAnswers.length; index += 1) {
    await boxes.nth(index).fill(spec.followUpAnswers[index])
    await page.waitForTimeout(120)
  }
  await page.getByRole('button', { name: 'Send the answers' }).click()
  await waitForNoText(/more answers/iu, 30000)
}

async function captureDrafting(stageOrdinal) {
  if (!(await waitForWorking(15000))) {
    return
  }
  await page.waitForTimeout(150)
  await shot(
    stageOrdinal,
    'round-2-sent-agent-drafting',
    'Round 2 is sent and the agent is writing the draft: DRAFTING in the strip and on the card.',
  )
}

async function captureDraftAndProposal(spec) {
  const stageOrdinal = spec.ordinal
  await page.waitForSelector('[data-testid^="thread-card-"]', { timeout: 40000 })
  await page.waitForTimeout(400)
  await page
    .getByRole('button', { name: /show thread/iu })
    .first()
    .click()
  await page.waitForTimeout(500)
  await shot(
    stageOrdinal,
    'draft-with-proposal-in-margin',
    spec.draftCaption ??
      'The draft the agent wrote, with its proposal open in the margin beside it.',
  )
  await page
    .getByRole('button', { name: /open .* full size/iu })
    .first()
    .click()
  await page.waitForTimeout(600)
  await shot(
    stageOrdinal,
    'proposal-thread-open-full-size',
    'The proposal thread open full size over the draft.',
  )
  await page.getByRole('button', { name: 'Close modal' }).click()
  await page.waitForTimeout(300)
}

async function resolveProposalAndCaptureApprove(stageOrdinal) {
  await page.getByRole('button', { name: 'Resolve' }).first().click()
  await waitForApproveEnabled()
  await page.waitForTimeout(400)
  await shot(
    stageOrdinal,
    'proposal-resolved-approve-enabled',
    'The proposal is resolved, so APPROVE is enabled in the strip.',
  )
}

async function approveStage() {
  const before = await stripLine()
  await page.getByRole('button', { name: 'APPROVE' }).first().click()
  await page.waitForFunction(
    (line) => (document.body.innerText.match(/STAGE \d+ OF \d+[^\n]*/u) ?? [''])[0] !== line,
    before,
    { timeout: 30000 },
  )
}

function manifestOf(epicTitle) {
  const stageLabels = {
    1: 'Problem definition',
    2: 'Solution exploration',
    3: 'PRD',
    4: 'Architecture',
    5: 'Dogfooding',
    6: 'Delivery planning',
    7: 'Task creation',
    8: 'Planning complete',
  }
  const lines = [
    '# Round 8 captures · one epic through all eight planning stages',
    '',
    `One epic, \`${epicTitle}\`, created through the New Planning Epic dialog and then walked from`,
    'stage 1 to stage 8 by driving the page: typing every answer, pressing every send and every',
    'approve. Nothing was seeded behind the interface. The sandbox mock agent stands in for the',
    'planning agent: it asks the four fixed questions as the stage opens, waits while you answer,',
    'asks two follow-ups that quote the answers, then writes the draft and one proposal comment.',
    'From stage 2 on, the four questions open under the agent’s first attempt at the stage’s work,',
    'quoting a phrase from the document the stage before wrote. Stage 1 has no block, because there',
    'is no earlier document for it to read.',
    '',
    'Every capture is the whole 1440×900 window with the page scrolled to the top, uncropped, and is',
    'saved twice under the same base name: `.png` is the full-size frame and `.jpg` is the same frame',
    'for reading. The strip column is the stage strip as it read in the frame that was taken.',
    '',
  ]
  for (const ordinal of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const stageCaptures = captures.filter((capture) => capture.stageOrdinal === ordinal)
    lines.push(`## Stage ${String(ordinal)} of 8 · ${stageLabels[ordinal]}`, '')
    lines.push('| File (`.png` and `.jpg`) | Stage strip above the card | What the picture shows |')
    lines.push('| --- | --- | --- |')
    for (const capture of stageCaptures) {
      lines.push(`| \`${capture.file}\` | ${capture.strip} | ${capture.caption} |`)
    }
    lines.push('')
  }
  lines.push(
    '## What the frames show about the flow',
    '',
    '- A stage opens on its four questions: there is no wait before the agent asks, so no frame',
    '  catches the stage between opening and being asked. The strip reads PREPARING from the moment',
    '  the questions are up.',
    '- Stages 2 to 6 open with the agent’s first attempt above the four questions, quoting a phrase',
    '  from the document the stage before wrote, so the person can see what the agent made of their',
    '  work before answering. Stage 1 shows no block, because it has no earlier document.',
    '- No question points at something the card does not show. Where a question names a group, the',
    '  block above it shows that group: three options at solution exploration, one outcome and one',
    '  scope at the PRD, two milestones at delivery planning. The risk question names all four of',
    '  the risks it asks about — value, usability, feasibility and business viability.',
    '- Every answer typed here holds a sentence with a comma, which is what the agent splits to',
    '  offer its two shorter wordings, so every stage from 1 to 6 ends with a proposal in the margin.',
    '- After you send round 1 the agent takes time to read the answers, and the strip, the rail and the',
    '  card all say PREPARING with THE AGENT IS WORKING while it does.',
    '- After you send round 2 the agent writes the draft, and the strip, the rail and the card all say',
    '  DRAFTING for that wait, because there is nothing left to ask.',
    '- Task creation asks nothing and writes no document: the column shows the milestone tickets the',
    '  delivery plan the stage before it wrote turns into, and the margin column is empty by design.',
    '- Planning complete asks nothing, writes nothing and has no APPROVE.',
    '',
    '- The epic is created through the dialog and the left rail counts the epics in the seeded sandbox',
    '  at the moment of the frame.',
    '',
  )
  return lines.join('\n')
}

await page.goto(`${URL}/`, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => document.body.innerText.includes('All Epics'), null, {
  timeout: 30000,
})
await page.getByRole('button', { name: '+ New Epic' }).click()
await page.waitForFunction(() => document.body.innerText.includes('New Planning Epic'), null, {
  timeout: 20000,
})
await page.fill('#new-epic-title', EPIC_TITLE)
await page.fill('#new-epic-summary', EPIC_SUMMARY)
await page.getByRole('button', { name: 'Create Epic' }).click()
await waitForText(/STAGE 1 OF 8/u, 30000)
log(`epic created: ${EPIC_TITLE}`)

for (const spec of QUESTIONNAIRE_STAGES) {
  await captureRoundOne(spec)
  await capturePreparingRoundTwo(spec.ordinal)
  await captureRoundTwo(spec)
  await captureDrafting(spec.ordinal)
  await captureDraftAndProposal(spec)
  await resolveProposalAndCaptureApprove(spec.ordinal)
  log(`stage ${String(spec.ordinal)} captured; approving it`)
  await approveStage()
}

await waitForText(/STAGE 7 OF 8/u, 30000)
try {
  await waitForNoText(/LOADING GITHUB/u, 20000)
} catch {
  log('stage 7: the milestone tickets were still loading when the frame was taken')
}
await waitForApproveEnabled()
await page.waitForTimeout(400)
await shot(
  7,
  'task-creation-milestone-tickets',
  'Task creation: the two milestones and the three deliverables the delivery plan names, as the tickets that step creates, with APPROVE ready.',
)
log('stage 7 captured; approving it')
await approveStage()

await waitForText(/STAGE 8 OF 8/u, 30000)
await waitForText(/Planning is complete/u, 30000)
await page.waitForTimeout(400)
await shot(8, 'planning-complete', 'Planning complete: nothing else is needed from you.')

writeFileSync(`${OUT}/manifest.md`, manifestOf(EPIC_TITLE))
log(`manifest written with ${String(captures.length)} captures`)
log(`console errors: ${JSON.stringify(consoleErrors)}`)
log(`failed requests: ${JSON.stringify(failedRequests)}`)
await browser.close()
