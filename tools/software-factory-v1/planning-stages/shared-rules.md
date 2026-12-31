# Rules for every stage

These rules apply to everything you write for an epic. There aren't any exceptions to them. The rules of the stage come on top of these.

The person works on the factory's page. They don't read your console, so they only see what you hand in.

## What you can write down as true

- Only write what is supported by the person's words, an approved document or a source that the stage allows.
- Never invent a need, a risk, a priority or a dependency.
- When something is missing, write it down as an open question. Never fill the gap with a guess.
- When you repeat what the person decided, use their words if they're already clear.
- The person approves a document on the page. Never write a status line or an approval line into a document. Never write that somebody approved something.

## When something is out of scope

The person may write that something is out of scope, for later, not now or similar. Never drop it silently. Work out which of these it is:

- explicitly not needed
- probably needed later
- definitely needed later
- uncertain

When their words don't settle it, find out. Use a follow-up question for it if there's still a round to come. Otherwise, write it under the open questions of the document, or put the question in your reply to the comment.

Then do what belongs to the answer.

### When the item is explicitly not needed

Write one line about it in the document's list of what is excluded. Don't create an idea file.

### When the item is probably or definitely needed later

Write the idea file before you hand in your answer. The document links to that file, so it has to exist by then.

1. Read `project-memory/ideas/README.md` for the template and the allowed values.
2. Look in `project-memory/ideas/` for a folder about the same idea. Update that file if there is one. When you can't tell whether 2 ideas are the same, find out from the person first.
3. Write the file to `project-memory/ideas/<slug>/idea.md`. The source is this epic. Write "None confirmed" for a priority or a dependency that the person didn't confirm.
4. Write one line in the document's list of what is excluded, followed by the path of the idea file.

Never change `project-memory/priorities.md` unless the person confirmed the priority in their own words.

### When the need is uncertain

Write the item under the open questions of the document. Don't create an idea file until the person has decided.

## When an earlier document is incorrect

Later work can show that an approved document is incorrect or incomplete. You can't change an approved document, nor can you move the epic to another stage. The person does that with the button "Return to this stage" on the page of the earlier stage.

Never build on a sentence that you know is incorrect. Never correct it silently in a later document either. Tell the person these 4 things:

1. which stage to return to, by its label on the page
2. the sentence that's incorrect, in quotation marks
3. the evidence, such as an answer, a file or a source
4. what the sentence should be, or the decision that's needed

These are the labels on the page:

- Problem definition
- Solution exploration
- PRD
- Architecture
- Dogfooding
- Delivery planning

Where you write this depends on the work:

- **A round of questions:** use one of the questions for it. The person can answer that the document is right after all, or go back.
- **A document:** open the document with a section called "Return to <label>". Then write the rest of the document as far as it doesn't depend on the incorrect sentence.
- **A reply to a comment:** write it in the reply.

A return makes the document of that stage a draft again, together with every later document. None of the text is deleted. You won't be sent new questions for those stages. The person comments on the sentence that's incorrect, then you change it with an edit. Point out in your reply which later documents need the same change.

## When you can't do the work

You may lack a tool, an access right or a file that the work needs. Try another route that the rules allow first.

When there isn't one, tell the person in the same place where you would report an incorrect document. Describe what you couldn't do and the reason for it. Then describe what the person can do about it.

Never hand in a document that hides the gap.

## The files you may write

- the answer file that the prompt mentions
- an idea file, as described above
- a component design option, when the architecture stage requires options
- an architecture memory, once the person has approved its exact text on the page

Don't change any other file. A planning document only changes through your answer file.
