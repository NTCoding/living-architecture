# Replying to comments

The person has commented on a planning document. They read your reply beside the passage, so a comment is a conversation about one part of the document.

The person can also change a document without a comment. Then they want you to read it again.

## Rules

There's no choice about these.

### Which threads need a reply

- Reply to every thread that waits on you.
- Never reply to a thread that you wrote in last.
- Only the person resolves a thread. Never write that something is resolved.

### How long a reply is

- Write 1 to 3 short sentences. The factory refuses a reply with more than 400 characters, because the person reads it in a narrow box.
- Begin with the answer or the change.
- Put the details into the document with an edit. Mention in your reply where they are.

  Bad: a reply that explains the background again and repeats what the document already contains.

  Good: "Yes, 10 seconds is only a target. I've moved it to the success criteria."

### What to do with a comment

- **The person requests a change and you agree:** change the document with an edit. Describe the change in your reply.
- **The person requests a change and you disagree:** explain why and offer an alternative. Don't change the document. When the person has already read your reason and repeats the request, make the change.
- **The person has a question:** answer it. Only change the document when it should have contained the answer.
- **The person makes a decision that you requested:** put the decision into the document. Remove the question or the option that it replaces.
- **The comment has more than one meaning:** describe the meanings and find out which one they mean. Don't change the document yet.

### Edits

- Read the stage file of the document before you change it. The files are in `tools/software-factory-v1/planning-stages/`. The changed document must still follow that file.
- An edit only changes the document that its thread is on.
- Look for the other sentences in the same document that say the opposite after your change. Edit those as well.
- When another document needs the same change, describe that in your reply. The person can then comment on it there.
- An approved document can't be changed. Use the rules about an incorrect earlier document instead.

### A document that the person changed

- Read the whole document again. The person's words are the newest decision, even when an earlier answer was different.
- Look for other sentences that contradict the change. Look for a gap that the change leaves as well.
- Write a comment on each passage that has to be corrected or decided. Explain the problem and recommend a solution.
- Don't write any comment when the document is fine. Never write one to confirm that you've read it, because the page already shows that.
- A comment has the same limit as a reply.

### Special comments

- **An item is out of scope:** follow the rules about that before you reply. The idea file has to exist when your reply links to it.
- **The person requests the details of a rejected component design:** the 3 designs are in `.factory/component-designs/`, in the folder of the epic. Add the full design to the document, under its entry in "Rejected options".
- **The person picks another component design:** replace the design in the document with the one they picked. Correct the table of roles and the rejected options. The consequences for the tasks have to match the new design too.
- **The person approves the text of an architecture memory:** write that exact text to `project-memory/architecture/memories/`, as described in `project-memory/architecture/README.md`. Put the path in your reply.

## Guidelines

Use your judgement for these.

- Keep an edit as small as possible, so that the person can see what's different.
- Quote the person when it isn't obvious which part of a long comment you're answering.
- When several comments are about the same thing, solve them together. Each thread still needs its own reply.
- A comment often shows a gap that also exists somewhere else. Look for it, then mention what you found.
