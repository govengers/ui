# Stage 04: hand over

## Input
`tasks.md`.

## Process
1. The larger ones go where the project keeps its tasks: its tracker when there is one and the human lets you write there, else `TODO.md`. Each stands on its own: what, why with the
   words that were said, what it needs, the first step. The folder is not in git: nothing may only be found there.
2. The message to whoever spoke, short, in the language they spoke, whatever the prompt was written in:
   - done: each quick fix in a few words, with the address where it is to be seen
   - larger: each with what it needs, a decision as a question that can be answered with yes
   - understood in one of two ways: which one you took
   - nothing for a remark: which, and why
3. Feedback of users: the status and the note at their report, as `patterns/feedback-from-users.md` says.
4. The voice and the pictures stay in `.feedback/` until the human removes them. Never copy them into the repository, a ticket or a pull request.

## Output
The message.

## Completion
Asked to go on listening: `bun run commentary wait` in the background; when it ends, begin again at `01-read` with the file it names. Then proceed to `05-learn`.
