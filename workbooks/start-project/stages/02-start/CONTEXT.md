# Stage 02: start

## Input
Folder, look, data and name from `01-preflight`.

## Process
1. `copy start <look> --name "<Name>"`, with `--livewire` when that is where the data comes from. It writes the project's files,
   the frame with the pieces it needs, the look with its letters, the workbooks to `docs/ui/`, three skills to `.claude/skills/`,
   lint, contrast and the map of actions to `scripts/`, `src/ui/INDEX.md`.
2. Files that were there stay. The new version lies beside each as `<file>.new`: take over what the project lacks, keep what it
   has, delete the `.new`. In `main.ts` the order of the styles matters: tokens, base, motion, fonts, preset, then the
   project's own.
3. With `--livewire`: the generator of the server writes `src/api/` before anything else is run, for without it nothing compiles. No server to
   generate it from yet: say so and start without the flag. The frame names reads and calls the server may not have
   (the command lists them): take the piece out of `src/App.vue` whose reads are missing. `BACKEND_URL` is the server for the dev proxy, `http://localhost:8080` without it.
4. Feedback stays in: "Send feedback" for everybody and the page `/feedback` where it is worked through are a standard part of every project (D211). A server that lacks its
   table, reads and calls gets them by `patterns/feedback-from-users.md`. Only when somebody asks for it to go: `users: false` in `src/feedback.ts`.
5. `bun install`, or the package manager whose lock file is there.
6. A direction beyond the look is wanted: run `workbooks/design-direction/` now, it writes the preset stage 03 names.

## Output
```
govengers/ui @ <commit>, look <name>, data <in the browser|livewire>
merged: <file...|none>   taken out of the frame: <pieces|none>
```

## Completion
Proceed to `03-contract`.
