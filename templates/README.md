# Templates

The files `copy.ts start <look>` (`just copy start <look>` in a checkout) writes into a project beside the pieces and the look. What goes where stands in
`scripts/site/project.ts`; `just template-check` starts both shapes in an empty folder and runs their gates. `%LOOK%`, `%NAME%`, `%LAYOUT%`, `%START%`, `%LIST%`,
`%SUITS%`, `%LETTERS%`, `%COMMIT%` and `%DATE%` are filled in on the way.

A file that a project has already stays; the new one lies beside it as `<file>.new`. `AGENTS.md`, `justfile` and `.gitignore` are appended to; `package.json` gets what it
lacks.

| Every project | |
|---------------|-|
| `project/DESIGN.md` | the design contract: look, letters, recipes, rules, exceptions |
| `project/AGENTS.md`, `CLAUDE.md` | which task begins with which workbook, and the rules outside of them |
| `project/index.html`, `vite.config.ts`, `tsconfig.json`, `gitignore`, `justfile` | the build; `@` is `src` |
| `project/feedback.ts` | `src/feedback.ts`, the switches for feedback: `users` for sending it and the page where it is read, `commentary` for speaking it while developing. On in both shapes |
| `project/app-map.ts` | `scripts/app-map.ts`, the map of routes and actions for an agent in the application |
| `project/ci-ui.yml` | steps for a CI job, not copied |

| Data in the browser (without a flag) | |
|--------------------------------------|-|
| `prototype/main.ts`, `App.vue`, `router.ts`, `Home.vue` | the frame of the look, one area, one page |
| `prototype/data.ts` | `src/mock/data.ts`: rows, fields, calls, an upload |
| `prototype/feedback.ts` | `src/mock/feedback.ts`: the same for the feedback, which `data.ts` takes in |
| `prototype/api.ts`, `types.ts`, `filters.ts` | what the generator of a livewire server writes later, under the same names |
| `prototype/pair.ts` | the connection `main.ts` gives to the pages |

| Sign-in and a livewire server (`--livewire`) | |
|----------------------------------------------|-|
| `project/main.ts`, `App.vue`, `router.ts`, `Home.vue` | the frame with sign-in, notifications, feedback, release notes and search |
| `project/session.ts`, `LoginRoute.vue` | the session and the sign-in pages |
| `project/changelog.ts`, `changelog/0.1.md` | the release notes the application shows |

With them come the workbooks and the knowledge (`docs/ui/`), three skills (`.claude/skills/`), and `scripts/ui-lint.ts` and `scripts/contrast.ts` as they are here.
