# Report template

How to write `REPORT.md` for step 8 of [`implement-plan`](SKILL.md), and the reply to the user.

## Who reads it

Someone who asked for the plan to be built and then walked away. They did not watch the run, have not read `ACCEPTANCE.md`, `LOG.md` or any evidence file, and may not know the code. They want to know, in this order: is it done, can I trust that, what do I need to do, and what happened along the way. They should get all of that from this one file without opening another.

## How to write it

- **Plain English, short sentences.** Say what happened and what it means. "I added three todos to an empty list; it printed `added 1`, `added 2`, `added 3`" beats "A6 PASS (`final-criteria.log`)".
- **No internal labels in the text.** Criterion ids (`A7`), decision ids, node names, commit hashes, "DAG", "worktree", "nit", "red test", "deviation" and tool names mean nothing to this reader. Describe the thing instead: "the part that saves todos to disk", "a test I broke on purpose to make sure it notices". The one place ids and file paths belong is [Where the proof is](#template), at the end.
- **Show, don't cite.** When a result matters, quote what you actually saw: the command and the line it printed. A reader should be able to believe the sentence without opening the evidence.
- **Name every choice you made for them.** Anywhere the plan was silent and you decided, say what you decided, in terms of what a user would notice, and why.
- **Never round up.** "Works" means you saw it work on the final version. If you did not, say "not checked" and why, in the same plain words.
- Explain any unavoidable technical term the first time, in a few words.

## The verdict

Pick exactly one, and say it in the first line:

- **Done**: everything the plan asked for works on the final version, in your own run; the project's checks pass with nothing newly broken; nothing serious is left open.
- **Done, with gaps**: nothing is broken, but some things could not be checked, or a known problem was left for later. Name each gap in the bottom line.
- **Not done**: something the plan asked for does not work, the project's checks fail, or the run stopped early (for example, to ask you a question).

## Template

```markdown
# <What was built, in plain words>

**<Done | Done, with gaps | Not done>.** <Two or three plain sentences: what works now, whether you can rely on it, and the one thing, if any, the reader must do next.>

## What changed

<A short list of what someone using the project can now do, or what now behaves differently, each with a tiny example of using it. No file names unless the reader will need them.>

## How I know it works

<One line per thing the plan asked for, in plain words: what I did, what I saw, and the result: **Works**, **Doesn't work** or **Not checked** (and why). Group related lines. Quote real output for the ones that matter.>

I ran all of this myself on the final version, after every piece was combined, not on earlier drafts. The project's own checks (<the command, in words: "the linter and all tests">) pass: <before> tests before, <after> now, nothing failing.

## What you should check yourself

<The shortest useful list, as numbered steps the reader can copy and run, each with what they should see. Put first anything marked Not checked, and anything that only a person can judge (does it look right, is the wording right). If there is truly nothing, say so and offer the one-minute check that shows the main result.>

## Choices I made for you

<Each place the plan did not say what to do, what I chose, what it means for someone using it, and why. "The plan didn't say what `todo done` should do without a number. It now prints how to use the command and stops, the same way an unknown command does.">

## How it went

<A short story in plain words: how the work was done (built directly, or split into N pieces built at the same time and why), what was checked along the way, what went wrong and how it was fixed, and anything a reviewer caught that was worth catching. Skip routine events.>

## Left for later

<Problems noticed but not fixed, and things the plan should decide next, each with why it matters. "None" if none.>

## Things I could not prove

<Anything above that rests on reasoning rather than something I ran, in plain words, with what it would take to prove it. "Nothing" if nothing.>

## Where the proof is

<For readers who want to dig in: the branch and commit, the evidence folder, and a short list mapping each claim above to the file that shows it. This is the only section that uses ids and file paths.>
```

## The reply to the user

Your final message is what they read first. Write it in the same plain style, and keep it short:

1. The verdict and the bottom-line sentences.
2. **How I know it works**, condensed to the few lines that matter most.
3. **What you should check yourself**, in full.
4. **Choices I made for you**, in one line each.
5. The path to `REPORT.md` for the rest.
