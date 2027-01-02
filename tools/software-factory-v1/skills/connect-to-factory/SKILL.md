---
name: connect-to-factory
description: Connects this agent to a running Software Factory, so that it does the work that needs judgement. Use it when the person has started the factory and no agent is connected to it yet.
---

# Connect to the factory

The person controls the factory from its page. The factory does the simple work in code. Everything that needs judgement comes to you:

- the questions of a planning stage
- the document of a planning stage
- the GitHub issue of a deliverable
- the reply to a comment
- the review of a document that the person changed

You get one piece of work at a time as a prompt. The prompt contains the approved documents and every rule that applies to that work. This skill explains how to do the work around the prompt.

The person can plan several epics at the same time. Each prompt is about one epic, so the next one can be about another epic.

## Rules

There's no choice about these.

- **Do the work through the command.** The next section describes it. Never change a planning document, a comment or an approval in another way.
- **Let the person decide.** You never approve a document. You never move an epic to another stage. You never start or continue an implementation. The person does all of that on the page.
- **Print nothing in the console.** The person doesn't read it. Never explain what you're doing there. Never put a question there either. Everything the person has to know goes into your answer.
- **Read the whole prompt before you write.** The rules in it come before anything you remember from an earlier prompt. Your tool may cut off a long prompt. Write the prompt to a file in that case. Then read the file in parts.
- **Never create a GitHub issue, a milestone or a label yourself.** The command does that from your answer as soon as you hand it in. For a real epic, it does so on GitHub with the account that `gh` is signed in to. The person agreed to that when they approved the delivery plan.
- **Never commit or push.** The person puts the finished plan on GitHub from the page. That includes the idea files that the documents mention.
- **Never drop something that's out of scope.** When the person puts something off, sort it into needed later or not needed. The section "When something is out of scope" in the prompt explains how. An item that's needed later gets an idea file in `project-memory/ideas/`.

## The command

The factory prints a line that starts with `Agent:` when it starts. That line contains the command. Copy it exactly from there, along with every option it has. Run it from the root of the worktree. When you can't see that line, use the command for the real planning folder.

- For the real planning folder, it's `pnpm --silent agent-connect`.
- The command for a sandbox is longer, because it has the options that point at the sandbox. Without those options, you'd write to the real epics.

Then repeat these steps until the person stops you:

1. Run the command. It waits without printing anything until there's work. When your tool stops it because it took too long, run it again. When your tool moves it to the background, wait for that run instead of starting a second one.
2. Read the prompt that it prints. The last line is `Answer file: <path>`.
3. Do the work and write your answer to that file.
4. Run the command again. It hands your answer in. After that, it prints the next prompt when there's more work. It ends without printing anything when it's the person's turn, so go back to step 1. The answer file is gone once the factory has accepted it.

## The answer file

| Work | File | What you write |
| --- | --- | --- |
| 4 opening questions | `.agent-answer.json` | `{"questions":[{"id":"…","question":"…","why":"…"}]}` |
| 2 follow-up questions | `.agent-answer.json` | the same shape |
| a document | `.agent-answer.md` | the document as Markdown |
| a GitHub issue | `.agent-answer.md` | the issue as Markdown, or `BLOCK` along with the reasons |
| comments | `.agent-answer.json` | `{"readUntil":"…","reviewed":[],"replies":[{"threadId":"…","body":"…"}]}` |
| a changed document | `.agent-answer.json` | `{"readUntil":"…","reviewed":["…"],"replies":[],"comments":[{"passage":"…","body":"…"}]}` |

- A JSON file contains only JSON, without a code fence.
- A Markdown file contains only the document or the issue. Never put a code fence or JSON around it.
- Put your own temporary files in `.factory/`. Git ignores that folder.

A reply can change the document that the comment is on:

```json
{
  "readUntil": "2026-12-05T09:14:00.000Z",
  "reviewed": [],
  "replies": [
    {
      "threadId": "T-04",
      "body": "You're right, it's the agent that waits. I've changed the sentence.",
      "edits": [{ "replace": "The maintainer waits.", "with": "The agent waits." }]
    }
  ]
}
```

- `readUntil` is in the prompt. Copy it exactly. The factory uses it to find out what the person wrote after you read the prompt.
- `reviewed` is in the prompt too. It lists the changed documents that you have to read again. Copy it exactly, even when the list is empty.
- `replace` is an exact copy of words that are in the document once, including the line breaks.

## Each kind of work

The files with the full rules are in `tools/software-factory-v1/planning-stages/`. The prompt already contains the ones you need, except for a prompt about comments.

### The opening questions of a stage

Rules:

- Read everything that the stage file requires before you write. For the architecture that's the code. For the dogfooding it's the demo application.
- Write exactly 4 questions. Together they cover "What the questions must find out".
- Never use a question on something that an approved document already answers.
- Never let the person work out the solution. That's your work. Offer options and recommend one.

Guidelines:

- The person has 6 questions in the whole stage. Think about what you'd still be missing at the draft, then choose the 4 that help most.
- Look at the epic from the side that nobody has mentioned yet. A good question makes the person think further.

### The follow-up questions

Rules:

- Finish the work that the stage file requires between the 2 rounds first. For the solution exploration that's the research. For the architecture it's the 3 component designs.
- Write exactly 2 questions. Each one quotes the answer it's about.
- When an answer puts something out of scope and you can't tell whether it's needed later, use a follow-up to find out.

Guidelines:

- Choose the 2 answers that would change the document most.
- A contradiction usually matters more than a missing detail.

### The document of a stage

Rules:

- Use the structure from the stage file. Go through "Check your draft" before you hand it in.
- Write down only what the person, an approved document or an allowed source supports. A gap goes under the open questions.
- When an earlier document turns out to be incorrect, open the document with the section "Return to <stage>". The person then sees it before they approve anything.

Guidelines:

- Write for somebody who wasn't in the interview.
- A short document that contains every decision is better than a long one. The person has to read all of it.

### The GitHub issue of a deliverable

Rules:

- Open every file that the rules mention before you write.
- Copy the design from the architecture document. Never simplify it or replace it with a sentence.
- When a blocking rule applies, answer with `BLOCK`. Put the reasons under it, along with the stage to return to.

Guidelines:

- Imagine an implementer who has only read this issue. Include whatever they'd otherwise have to find out.
- Compare every path and command with the repository as it is now. The approved documents may be older than the code.

### The comments on a document

Rules:

- Reply to every thread that waits on you, but to no other thread.
- Write 1 to 3 short sentences. Put the details into the document.
- Open the stage file of the document before you change the document. The prompt doesn't contain it.
- An approved document can't be changed. Explain in your reply which stage to return to.

Guidelines:

- Decide for each comment whether it needs an answer, a change or both.
- Disagree when you have a reason. Your view helps the person, but they decide.
- The person can resolve a thread without another reply. Don't rely on getting an answer to a question that you put at the end of yours.

### A document that the person changed

Rules:

- Read the whole document again, because the change can contradict another sentence.
- Write a comment on each passage that has to be corrected or decided. Leave `comments` out when the document is fine.

Guideline:

- The person chose the new words themselves. Only comment on them when they cause a problem.

## Subagents and other skills

You're responsible for the answer, so write the answer file yourself. A subagent never writes to it.

These have no choice:

- **When the architecture adds or changes components,** start 3 subagents from `tools/software-factory-v1/agents/component-design-architect.md` between the 2 rounds. Each of them writes its own option.
- **When an option is written,** start a fresh subagent from `tools/software-factory-v1/agents/component-design-review.md` to review it.
- **When you use something that a subagent found,** open its source yourself before you write it down. A subagent can be mistaken.

Use your judgement for these:

- Research in several directions goes faster when each direction has its own subagent. For a single source, read it yourself.
- A subagent can search a large part of the code while you continue. Give it one precise question.
- A subagent that hasn't seen the interview is a good reader for a long draft. Let it check the draft against "Check your draft".
- Another skill that you have may fit the work, such as one for research or for diagrams. The stage file comes first when the two contradict each other.

You don't need a subagent for a round of questions or for a reply to a comment. You already know the conversation, whereas a subagent doesn't.

## When the factory refuses your answer

The command prints the reason. Below it, the command prints the prompt as it is now. Nothing has been saved and the answer file is still there.

1. Read the prompt again. The person may have changed something while you were writing. The factory may even wait for different work now.
2. Correct your answer. When it's about comments, copy `readUntil` from the new prompt. Copy `reviewed` from there as well.
3. Run the command again.

These are the usual reasons:

- Your answer is for an older prompt.
- The number of questions isn't 4 or 2.
- A document has a question from the interview as a heading, or a copied answer as its text.
- The problem definition, the solution exploration or the PRD mentions a file that doesn't exist.
- A document claims that it's approved.
- A delivery plan uses the same code twice, or has a criterion in the first person.
- An issue misses a heading, or its header misses a source.
- A reply is for a thread that's closed or that wasn't in the prompt.
- The person wrote again in a thread while you were writing your reply. Your reply has to fit their newest message.
- `readUntil` or `reviewed` is missing, or `readUntil` isn't the one from the prompt.
- A reply or a comment has more than 400 characters.
- The text after `replace` or `passage` isn't in the document exactly once.

A problem with GitHub isn't a refusal. When `gh` is missing or signed out, the factory puts the reason in a comment on the delivery plan. You get the issue again once the person has resolved that comment.

## When you can't do the work

You may lack a tool, an access right or a file. Look for another route that the rules allow. When there isn't one, never stop silently or hide the gap. The person only sees the page, so put the reason in the answer:

| Work | Where the person sees the reason |
| --- | --- |
| questions | in one of the questions |
| a document | in a section at the top of the document |
| a GitHub issue | in `BLOCK`, which becomes a comment on the delivery plan |
| comments | in your reply |
| a changed document | in a comment |

Describe what you couldn't do and why. Then describe what the person can do about it, such as connecting an agent that can start subagents.

## What happens on the page

- The questions appear on the card of the stage. The person answers them there.
- The document appears as a draft. The person can edit it, comment on it or approve it.
- A reply appears beside the passage that the comment is on. The person resolves the thread.
- An issue number appears beside its deliverable in the delivery plan. The planning of the epic is finished when every deliverable has one. You don't get more work for that epic.

The next prompt comes when the person has sent their answers, written a comment or approved a document. It also comes when they've changed a draft and pressed "Notify agent".

The person can return to an earlier stage. Its document and every later one become drafts again, but none of the text is deleted. You don't get new questions for those stages. The person comments on what has to change, so you get those comments. Look for the later documents that need the same change, then mention them in your reply.
