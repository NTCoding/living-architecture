---
name: optimize-factory
description: Turns the [FACTORY] comments of a pull request, or a weakness that the person describes, into one GitHub issue that improves the software factory. Use it to stop the same mistake from coming back.
---

# Optimize the factory

A mistake in a pull request usually passed several stages before somebody noticed it. This skill finds out why the factory let it through. The result is one approved GitHub issue that changes the factory, so that the same mistake is prevented or detected next time.

You discuss the points with the person in the conversation. Never run this skill on your own initiative while you serve the factory with `connect-to-factory`.

## Input

- **A pull request**, as a number or a URL. You work from the comments that start with `[FACTORY]`.
- **A description** of a weakness, in free text.

When there's no input or it's unclear which of the 2 it is, find out from the person first.

## Rules

There's no choice about these.

- Never fix the product code of the pull request. Only change the way in which the factory prevents or detects the problem.
- Never edit a file while you run this skill. Somebody implements the issue later on a separate branch.
- Read `docs/factory/factory-map.md` first. It shows which parts the factory has and where their source files are. It isn't proof that something is enforced, so read the source files in full as well.
- Never work with a part of the comments or a part of the earlier issues. If you can't read all of them, tell the person instead of continuing.
- Analyse the 5 stages of the factory in the fixed order below. When a stage isn't relevant, write why.
- Get the person's approval before you create the issue. The same applies to a comment on the pull request and to resolving a thread.
- Create exactly one issue for all the points together.

## Guidelines

Use your judgement for these.

- Prefer the option that enforces the most. Use this order:
  1. an automated check that always gives the same result
  2. a test or a fixture that proves that a check works
  3. a gate in CI or in the workflow
  4. an instruction for an agent or a line in a convention
- An instruction is the last resort. Agents have often read the rule that they broke.
- Don't stop at one local fix. The same bad idea is usually repeated in more than one stage, so show that chain.
- Look at the role enforcement before you suggest a lint rule. A role is often the more direct solution.
- Extend something that exists before you add something new.

## Step 1: Collect the comments

When the person described a weakness, there aren't any comments to collect. Repeat the weakness in your own words, so that the person can correct you. Read the source files that it's about, then continue with step 2.

For a pull request, start with these 2 commands:

```bash
gh repo view --json nameWithOwner
gh pr view <number or URL> --json number,url,title,body,headRefName,baseRefName,comments,reviews,files
```

Get the review threads. `--paginate` gets every page, as long as the query contains `$endCursor` and `pageInfo`:

```bash
gh api graphql --paginate \
  -F owner='<owner>' -F name='<repository>' -F number=<number> \
  -f query='query($owner: String!, $name: String!, $number: Int!, $endCursor: String) {
    repository(owner: $owner, name: $name) {
      pullRequest(number: $number) {
        reviewThreads(first: 50, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id isResolved isOutdated path line startLine
            comments(first: 100) {
              totalCount
              nodes { databaseId url body createdAt author { login } }
            }
          }
        }
      }
    }
  }'
```

When a thread has more than 100 comments, get the rest of that thread too:

```bash
gh api graphql --paginate -F threadId='<thread id>' \
  -f query='query($threadId: ID!, $endCursor: String) {
    node(id: $threadId) {
      ... on PullRequestReviewThread {
        comments(first: 100, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes { databaseId url body createdAt author { login } }
        }
      }
    }
  }'
```

Then select the sources:

- Include every open thread in which a comment starts with `[FACTORY]`. A thread that CodeRabbit started counts too.
- Include every general comment on the pull request that starts with `[FACTORY]`.
- Leave out resolved threads. When a resolved or outdated thread seems relevant, find out from the person whether to include it.

Read each source completely. Read the code it's about too, along with enough of the code around it to understand the pattern.

## Step 2: Search the earlier issues

Every improvement of the factory is a GitHub issue with the labels `factory` and `factory optimization`. Those issues are the memory of the factory.

```bash
gh issue list --state all --limit 1000 \
  --label 'factory' --label 'factory optimization' \
  --search '<keywords> in:title,body' \
  --json number,title,state,url,body
```

Search several times with different keywords. Use words from the comments, the file paths, the rules or the parts of the factory. For each issue that matches, write down:

- its URL
- what is similar
- how it was solved
- what that means for this proposal

When nothing matches, write that you didn't find an earlier issue.

## Step 3: Analyse each point

Write down which mistake keeps coming back. Then go through the 5 stages in this order:

| Stage | Where to look |
| --- | --- |
| 1. PRD creation | `tools/software-factory-v1/planning-stages/`, `tools/software-factory-v1/agents/` or `tools/software-factory-v1/scripts/stage-draft-acceptance.ts` |
| 2. Task creation | `tools/software-factory-v1/planning-stages/task-creation.md` or `tools/software-factory-v1/scripts/issue-acceptance.ts` |
| 3. Task implementation | the planner or the implementer in `packages/dev-workflow-v3/domain-model/src/domain/agents/`, a lint rule, a test or a commit hook |
| 4. Role enforcement | the files in `.riviere/` |
| 5. Code review | `packages/dev-workflow-v3/domain-model/src/domain/agents/reviewer.ts`, `.claude/agents/`, `.coderabbit.yaml` or `docs/conventions/` |

Answer the same 4 questions for every stage:

- **Guardrails:** what existed at this stage to stop the mistake?
- **Failure:** what didn't work?
- **Reinforcement:** how did this stage repeat the bad idea or make it look normal?
- **Improvement:** what could change here?

### The role enforcement

Read these files completely:

- `.riviere/role-definitions/index.md`
- `.riviere/role-selection-guide.md`
- the definition of each role that's involved
- `.riviere/roles.ts`
- `.riviere/role-enforcement.config.ts`

Then answer these questions:

1. Which roles does the code have now?
2. Why could somebody have chosen those roles?
3. What do the role definitions really require?
4. Is the code really a concept of the domain?
5. Does the code satisfy the contract of its role when you compare it with a genuine example?
6. Why did the role enforcement allow it?
7. Can the role enforcement be extended so that it blocks the misuse?

### Which part of the factory to change

Use this table as a starting point:

| The mistake | The best place | How to verify |
| --- | --- | --- |
| Syntax or a code pattern | ESLint. Use an existing rule, a custom rule or `no-restricted-syntax`. | A sample that breaks the rule fails the lint check. |
| A naming pattern | A custom ESLint rule or an extension of the existing one | The test of the rule has rejected and accepted examples. |
| A folder, a layer or an import direction | Role enforcement | A fixture in a forbidden place fails the role check. |
| A test pattern | A lint rule for tests | A test that breaks the rule fails the lint check. |
| Missing coverage | The Vitest coverage settings | The coverage command fails below the threshold. |
| A way around CI | A CI job or a step of the workflow | A command proves that the way around is blocked. |
| Something that a reviewer missed | The brief of the reviewer or a convention | A review of the original code finds the problem. |
| Something that CodeRabbit missed | `.coderabbit.yaml` or a guideline it reads | The configuration refers to the guideline. |
| A security problem or a secret | Semgrep, CodeQL or a CI job | The tool detects a sample. |
| A step that an agent skipped | A step or a check in the workflow | A test proves that the step can't be skipped. |
| Weak questions or a weak document | A stage file or a check on the draft | A sample of the weak document is refused. |
| Something that no tool covers | A new check, tool or agent | A test proves that it works. |

A new lint rule always needs a test that proves that it fails on bad code.

## Step 4: Discuss each point

Discuss the points one at a time. Use this structure for each of them:

```markdown
## Point <n>: <the mistake in a few words>

Source: <the URL of the comment, or the description of the person>

What keeps going wrong: <the pattern in plain words>

What stops it today: <what you found in the source files, with their paths>

The gap: <what isn't stopped>

How it got through: <the chain through the 5 stages, in a few sentences>

Earlier issues: <the URL and what you learned from it, or "None">

Options:

1. <the option> — enforcement: <always, partly or advice only>; false positives: <likely or unlikely>; proof: <how to verify it>
2. <the next option>

Recommendation: <the exact change, with the files>

Decision for you: <what the person has to decide. Leave the line out when there isn't anything>
```

Then find out whether you can create one issue for all the points. A plain "yes" is enough.

## Step 5: Create the issue

Issue #361 is the example to follow. Read it before you write:

```bash
gh issue view 361
```

Write for somebody who wasn't in the conversation:

- Use simple language and concrete code.
- Add a diagram when it helps to explain how the mistake got through.
- Describe the problem before the cause. The solution comes after both of them.
- Never add a section that nobody needs to understand the problem, such as "Approved tasks" or a marker for a tool.

The title is `Factory optimization: <short summary>`. The body has this structure:

````markdown
## Problem

<the problem in plain words and what it costs>

- Pull request: <URL, or "Described by the maintainer">
- Source comments: <URLs>
- Earlier issues: <URL and its influence, or "None found">

## Concrete Examples

### `<path>`

<the code and why it shows the problem>

## Root Cause Analysis

### 1. PRD creation

- Guardrails: <…>
- Failure: <…>
- Reinforcement: <…>
- Improvement: <…>

### 2. Task creation

<the same list>

### 3. Task implementation

<the same list>

### 4. Role enforcement

<the same list, then the answers to the 7 questions about the roles>

### 5. Code review

<the same list>

### How the stages reinforced each other

<the chain from the first stage to the last>

## Proposed Solutions

### Options considered

- <the option, how strongly it enforces, how reliable it is and how to verify it>

### Rejected options

- <the option and the reason>

### Prescribed solution

- PRD creation: <the exact change, or "No change" with the reason>
- Task creation: <…>
- Task implementation: <…>
- Role enforcement: <…>
- Code review: <…>

## Verification Plan

- <how each change is proven, such as a failing fixture or a rule test>

## Documentation

- <`docs/factory/factory-map.md`, when a part of the factory is added or connected in another way>

## Acceptance Criteria

- [ ] <one observable result for each change>
````

Save the body to a file outside the repository. Then create the issue:

```bash
gh issue create \
  --title 'Factory optimization: <short summary>' \
  --label 'factory' --label 'factory optimization' \
  --body-file <path>
```

## Step 6: Answer the sources

Do this only when the issue exists. Reply to every source with this text:

```markdown
Factory optimization accepted.

Created issue: <URL>

Agreed solution:
- <the change in one line>

This thread can be resolved, because the pull request shouldn't contain changes to the factory.
```

For a review thread, use the `databaseId` of its first comment, because GitHub refuses a reply to a reply. Resolve the thread after the reply has succeeded:

```bash
gh api --method POST \
  'repos/<owner>/<repository>/pulls/<number>/comments/<databaseId>/replies' \
  -f body='<text>'

gh api graphql -F threadId='<thread id>' \
  -f query='mutation($threadId: ID!) {
    resolveReviewThread(input: { threadId: $threadId }) { thread { id isResolved } }
  }'
```

For a general comment, add a comment that contains the URL of the original:

```bash
gh pr comment <number> --body '<text>'
```

GitHub can't resolve a general comment, so tell the person which ones are left.

When a reply or a resolve fails, don't repeat it on your own. Report these:

- the URL of the issue
- the URL of the source
- the step that failed
- the exact error

## Your report

- the URL of the issue
- the threads that you resolved
- the comments that the person still has to handle
- what failed, if anything did
