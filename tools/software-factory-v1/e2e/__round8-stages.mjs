import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const OUT = process.argv[2]
if (OUT === undefined) {
  throw new Error('Usage: node __round8-stages.mjs <output-directory>')
}
// The frames are of this run only: a frame left from an earlier walkthrough would describe a card
// that no longer exists.
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const URL = 'http://127.0.0.1:4848'
const SANDBOX_ARTIFACTS_DIRECTORY =
  'tools/software-factory-v1/.test-sandbox/artifacts/planning/PRDs'
const MILESTONE_HEADING = /^### (M\d+): (.+)$/gmu
const DELIVERABLE_HEADING = /^#### (D\d+\.\d+): (.+)$/gmu
const EPIC_TITLE = `Waiting On Me Queue ${String(Date.now()).slice(-5)}`
const EPIC_SUMMARY =
  'A queue that names the one epic waiting on the maintainer, so a morning does not start with reading every epic.'

/**
 * Where this run's questions came from, read off the environment the sandbox was started with, so
 * the manifest names the assistant and the model rather than the word "the model".
 */
function questionSource() {
  const cli = process.env.FACTORY_STAGE_QUESTION_CLI
  if (cli === undefined || cli === '') {
    throw new Error(
      'Set FACTORY_STAGE_QUESTION_CLI (and FACTORY_STAGE_QUESTION_CLI_ARGS) on the sandbox, so the questions are written in this run instead of scripted.',
    )
  }
  const configuredArgs = process.env.FACTORY_STAGE_QUESTION_CLI_ARGS ?? '[]'
  const args = JSON.parse(configuredArgs)
  const modelIndex = args.indexOf('--model')
  const model = modelIndex === -1 ? undefined : args[modelIndex + 1]
  return model === undefined ? `\`${cli}\`` : `\`${cli}\` with \`${model}\``
}

const QUESTION_SOURCE = questionSource()
let epicSlug = ''
let deliveryPlan

// Every stage that asks a questionnaire asks two rounds: four questions the model writes as the
// stage opens, then two follow-ups it writes from the answers. The answers below are the person's,
// typed into the page, so the follow-ups and the draft that follows are written from them. Every
// stage also says what the block above its questions shows, because stage 1 is the only one with no
// block: there is no document before it for the agent to make a first attempt from.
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
    { timeout: 60000 },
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

const OPENING_WAIT_MS = 300000
const FOLLOW_UP_WAIT_MS = 300000
const DRAFT_WAIT_MS = 120000
const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']

function countWord(count) {
  return COUNT_WORDS[count] ?? String(count)
}

function capitalised(text) {
  return `${text.slice(0, 1).toUpperCase()}${text.slice(1)}`
}

/**
 * The question text the card is showing, read off the answer boxes, which the panel labels with
 * the question they answer. The round a stage opens in is the only round whose questions the
 * manifest quotes, because the follow-ups are written from the answers and not before them.
 */
async function questionsAsked() {
  return page.evaluate(() =>
    [...document.querySelectorAll('textarea[aria-label]')].map(
      (field) => field.getAttribute('aria-label') ?? '',
    ),
  )
}

/**
 * Types the answers this stage was given into the boxes between `fromBox` and `toBox`, in the order
 * the model asked. A stage is asked however many questions the model wrote; the answers are the
 * person's, so a card asking more than this script has answers for is a stop, not a box left empty.
 */
async function fillAnswers(answers, fromBox, toBox) {
  if (toBox > answers.length) {
    throw new Error(
      `The card asks ${String(toBox)} questions and this capture has ${String(answers.length)} answers written for the stage.`,
    )
  }
  const boxes = page.getByRole('textbox')
  for (let index = fromBox; index < toBox; index += 1) {
    await boxes.nth(index).fill(answers[index])
    await page.waitForTimeout(120)
  }
  return toBox - fromBox
}

async function captureRoundOne(spec) {
  const stageOrdinal = spec.ordinal
  await waitForText(/QUESTIONS ·/u, OPENING_WAIT_MS)
  await page.waitForTimeout(250)
  const questions = await questionsAsked()
  spec.roundOneQuestions = questions
  await shot(
    stageOrdinal,
    '4-questions-unanswered',
    `The stage opens on the ${countWord(questions.length)} questions the model wrote for this stage, none answered, with PREPARING in the strip. ${spec.firstAttemptSummary}`,
  )
  const boxCount = await page.getByRole('textbox').count()
  const typedFirst = await fillAnswers(spec.answers, 0, Math.min(2, boxCount))
  await shot(
    stageOrdinal,
    'two-answers-typed',
    `${capitalised(countWord(typedFirst))} of the ${countWord(boxCount)} answers are typed. ${spec.firstAttemptSummary}`,
  )
  await fillAnswers(spec.answers, typedFirst, boxCount)
  await page.waitForTimeout(250)
  await shot(
    stageOrdinal,
    'four-answers-send-enabled',
    `All ${countWord(boxCount)} answers are typed, so Send the answers is enabled. ${spec.firstAttemptSummary}`,
  )
  await page.getByRole('button', { name: 'Send the answers' }).click()
  await waitForNoText(/QUESTIONS ·/u, 60000)
}

async function capturePreparingRoundTwo(stageOrdinal) {
  if (!(await waitForWorking(15000))) {
    return
  }
  await page.waitForTimeout(150)
  await shot(
    stageOrdinal,
    'agent-preparing-follow-ups',
    'The first answers are sent and the agent is writing its follow-ups: PREPARING in the strip and THE AGENT IS WORKING on the card.',
  )
}

async function captureRoundTwo(spec) {
  const stageOrdinal = spec.ordinal
  await waitForText(/and I can write the draft/iu, FOLLOW_UP_WAIT_MS)
  await page.waitForTimeout(300)
  const followUps = await questionsAsked()
  spec.followUpQuestions = followUps
  const quotedFollowUps = followUps.map((question) => `“${question}”`).join(' / ')
  log(`stage ${String(stageOrdinal)} follow-ups: ${quotedFollowUps}`)
  await shot(
    stageOrdinal,
    'two-follow-up-questions',
    `The ${countWord(followUps.length)} follow-ups the model wrote from the answers, each quoting the answer it came from, under one sentence from the agent saying how many more answers it needs. Nothing repeats an answer already sent and no round is numbered.`,
  )
  const boxCount = await page.getByRole('textbox').count()
  await fillAnswers(spec.followUpAnswers, 0, boxCount)
  await page.getByRole('button', { name: 'Send the answers' }).click()
  await waitForNoText(/more answers/iu, 60000)
}

async function captureDrafting(stageOrdinal) {
  if (!(await waitForWorking(15000))) {
    return
  }
  await page.waitForTimeout(150)
  await shot(
    stageOrdinal,
    'follow-ups-sent-agent-drafting',
    'The follow-up answers are sent and the agent is writing the draft: DRAFTING in the strip and on the card.',
  )
}

/**
 * The delivery plan the model wrote, read from the sandbox it wrote it to. The stage 7 frame is
 * checked against this plan rather than against a count the caption hopes for.
 */
function headingsOf(markdown, pattern) {
  return [...markdown.matchAll(pattern)].map((match) => ({ code: match[1], title: match[2] }))
}

function deliveryPlanOnDisk() {
  const markdown = readFileSync(`${SANDBOX_ARTIFACTS_DIRECTORY}/${epicSlug}/delivery.md`, 'utf8')
  return {
    markdown,
    milestones: headingsOf(markdown, MILESTONE_HEADING),
    deliverables: headingsOf(markdown, DELIVERABLE_HEADING),
  }
}

function headingLabel(heading) {
  return `${heading.code} ${heading.title}`
}

function headingsLabel(headings) {
  return headings.map(headingLabel).join('; ')
}

function planCaption(plan) {
  const milestones = plan.milestones.map((milestone) => milestone.code).join(', ')
  return `The delivery plan the model wrote from the answers: ${countWord(plan.milestones.length)} milestones (${milestones}) and ${countWord(plan.deliverables.length)} deliverables, each acceptance line in the person’s words, with its proposal open in the margin beside it.`
}

async function captureDraftAndProposal(spec) {
  const stageOrdinal = spec.ordinal
  await page.waitForSelector('[data-testid^="thread-card-"]', { timeout: DRAFT_WAIT_MS })
  await page.waitForTimeout(400)
  await page
    .getByRole('button', { name: /show thread/iu })
    .first()
    .click()
  await page.waitForTimeout(500)
  let caption = 'The draft the agent wrote, with its proposal open in the margin beside it.'
  if (stageOrdinal === 6) {
    deliveryPlan = deliveryPlanOnDisk()
    spec.plan = deliveryPlan
    caption = planCaption(deliveryPlan)
    log(`stage 6 plan: ${String(deliveryPlan.milestones.length)} milestones`)
  }
  await shot(stageOrdinal, 'draft-with-proposal-in-margin', caption)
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

/**
 * Where a stage's questions came from, and the first round exactly as the model wrote it. A stage
 * that asks nothing says so rather than being left out, so no stage reads as an oversight.
 */
function questionSourceLines(ordinal) {
  const spec = QUESTIONNAIRE_STAGES.find((candidate) => candidate.ordinal === ordinal)
  const questions = spec?.roundOneQuestions ?? []
  if (questions.length === 0) {
    return ['Questions: none — this stage asks nothing, so none were written for it.', '']
  }
  const followUps = spec?.followUpQuestions ?? []
  return [
    `Questions: written by the model in this run — ${QUESTION_SOURCE}.`,
    '',
    'The first round, as the model wrote it:',
    '',
    ...questions.map((question, index) => `${String(index + 1)}. ${question}`),
    '',
    'The follow-ups, as the model wrote them:',
    '',
    ...followUps.map((question, index) => `${String(index + 1)}. ${question}`),
    '',
  ]
}

/** The milestones and deliverables the delivery plan names, so the manifest and the page agree. */
function deliveryPlanLines(ordinal) {
  const spec = QUESTIONNAIRE_STAGES.find((candidate) => candidate.ordinal === ordinal)
  const plan = spec?.plan
  if (plan === undefined) {
    return []
  }
  return [
    `The plan the model wrote: ${headingsLabel(plan.milestones)}, holding ${String(plan.deliverables.length)} deliverables (${headingsLabel(plan.deliverables)}).`,
    '',
  ]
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
    'approve. Nothing was seeded behind the interface.',
    '',
    `The questions are not scripted. Each stage opens on four questions the model writes in this run`,
    `through ${QUESTION_SOURCE}, from that stage’s own objectives and the documents approved before`,
    'it, and its two follow-ups are written the same way from the answers just sent, each quoting the',
    'answer it came from. Each stage’s draft is written the same way, from the objectives and the',
    'answers, as a document organised by subject rather than as the answers under their questions.',
    'The sandbox still stands in for the rest: it makes its first attempt at the stage and leaves one',
    'proposal comment. From stage 2 on',
    'the questions open under that first attempt, which quotes a phrase from the document the stage',
    'before wrote. Stage 1 has no block, because there is no earlier document for it to read.',
    '',
    'Every capture is the whole 1440×900 window with the page scrolled to the top, uncropped, and is',
    'saved twice under the same base name: `.png` is the full-size frame and `.jpg` is the same frame',
    'for reading. The strip column is the stage strip as it read in the frame that was taken. Each',
    'stage below quotes the first round exactly as the model wrote it, so the page can quote it too.',
    '',
  ]
  for (const ordinal of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const stageCaptures = captures.filter((capture) => capture.stageOrdinal === ordinal)
    lines.push(`## Stage ${String(ordinal)} of 8 · ${stageLabels[ordinal]}`, '')
    lines.push(...questionSourceLines(ordinal))
    lines.push(...deliveryPlanLines(ordinal))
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
    '- A stage opens on the four questions the model wrote for it, so the strip reads PREPARING until',
    '  they are up; no frame catches the stage between opening and being asked.',
    '- Stages 2 to 6 open with the agent’s first attempt above the four questions, quoting a phrase',
    '  from the document the stage before wrote, so the person can see what the agent made of their',
    '  work before answering. Stage 1 shows no block, because it has no earlier document.',
    '- The follow-ups quote the answer each one came from, in the person’s own words, so the card',
    '  shows which answer the agent is following up on.',
    '- Every answer typed here holds a sentence with a comma, which is what the agent splits to',
    '  offer its two shorter wordings, so every stage from 1 to 6 ends with a proposal in the margin.',
    '- After you send the first answers the agent takes time to read them, and the strip, the rail',
    '  and the card all say PREPARING with THE AGENT IS WORKING while it does. The wait is real: it',
    '  is the model writing the follow-ups.',
    '- The card never repeats an answer you already sent and never numbers a round: the follow-ups',
    '  sit under one sentence from the agent saying how many more answers it needs before it writes',
    '  the draft.',
    '- After you send the follow-ups the agent writes the draft, and the strip, the rail and the card',
    '  all say DRAFTING for that wait, because there is nothing left to ask.',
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
epicSlug = page
  .url()
  .split(/[?#]/u)[0]
  .split('/')
  .filter((segment) => segment.length > 0)
  .at(-1)
log(`epic created: ${EPIC_TITLE} (${epicSlug})`)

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
const shownByTaskCreation = await page.evaluate(() => {
  const text = document.body.innerText
  return {
    text,
    milestones: [...text.matchAll(/^M\d+ · /gmu)].length,
    deliverables: [...new Set([...text.matchAll(/\bD\d+\.\d+\b/gu)].map((match) => match[0]))],
  }
})
const missing = [...deliveryPlan.milestones, ...deliveryPlan.deliverables].filter(
  (heading) => !shownByTaskCreation.text.includes(heading.title),
)
if (
  shownByTaskCreation.milestones !== deliveryPlan.milestones.length ||
  shownByTaskCreation.deliverables.length !== deliveryPlan.deliverables.length ||
  missing.length > 0
) {
  const shown = `${String(shownByTaskCreation.milestones)} milestones and ${String(shownByTaskCreation.deliverables.length)} deliverables (${shownByTaskCreation.deliverables.join(', ')})`
  const planned = `${String(deliveryPlan.milestones.length)} milestones and ${String(deliveryPlan.deliverables.length)} deliverables`
  const absent = missing.map(headingLabel).join(' | ')
  throw new Error(
    `Stage 7 shows ${shown}, and the plan the model wrote names ${planned}. Missing from the card: ${absent.length === 0 ? 'nothing' : absent}.`,
  )
}
await shot(
  7,
  'task-creation-milestone-tickets',
  `Task creation: the ${countWord(deliveryPlan.milestones.length)} milestones the delivery plan names (${headingsLabel(deliveryPlan.milestones)}) and the ${countWord(deliveryPlan.deliverables.length)} deliverables under them (${headingsLabel(deliveryPlan.deliverables)}), as the tickets that step creates, with APPROVE ready.`,
)
log(
  `stage 7 verified: ${String(shownByTaskCreation.milestones)} milestones, ${String(shownByTaskCreation.deliverables.length)} deliverables`,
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
