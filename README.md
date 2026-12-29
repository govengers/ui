# govengers/ui

Vue 3 components, blocks and whole pages for business applications. You copy what you need, and from then on it is yours: no package to
install, no version to follow, no Tailwind. Everything about the look sits in CSS custom properties, so the same code is a calm ledger
in one product and a loud workshop screen in the next.

**[See it](https://govengers.github.io/ui/)**: seven sample applications that work, eight looks, every piece with its props and examples.

[![Six of the sample applications, each in its own look: accounting, team chat, an agent fleet, project management, document management, ERP](docs/applications.webp)](https://govengers.github.io/ui/apps)

## Use it

You need [Bun](https://bun.sh). A new project, in an empty folder:

```sh
curl -fsSO https://govengers.github.io/ui/copy.ts
bun copy.ts start ledger --name "Kontor"       # in one of the looks
bun install
bun run dev
```

Then, there or in a Vite project of your own, what you need next:

```sh
bun copy.ts list date                          # what is there for a word, or what to take instead
bun copy.ts FileUpload Chart                   # pieces, with all they need
bun copy.ts ListPage --as invoice,invoices     # a whole page for your records
```

It writes readable files into `src/`, never over one you have changed, and prints what is left to do: a route, a package, a call your server
has to give. `--update` brings untouched copies in `src/` up to date later,
also [those from before there was this command](patterns/updating-older-copies.md). A new project runs at once: its data lives in the browser until there is
a server, and no page changes when a livewire server comes. A page you copy for your records waits for them, and the project does not compile
before they are there: their fields and calls first, then its route.

The pieces take plain props. Those marked live take descriptors of a [livewire](https://github.com/govengers/livewire) server, or of the
one in the browser. A copy may need `vue-router`, `vue-i18n` and `date-fns`.

## Use it with an agent

Say this to Claude Code, Codex, Cursor or any other that reads files and runs commands:

> Build the interface with govengers/ui. Read https://govengers.github.io/ui/llms.txt first and follow it.

Every page of the site is also a Markdown file, every piece a JSON file with its code. A project that was started this way has the
rest with it: `DESIGN.md`, the contract of its look; a script that checks it; step-by-step workbooks for a new page and for judging one.
More, and the skill to install: [for agents](https://govengers.github.io/ui/agents).

## Say what is wrong with it

A project that was started this way takes feedback in two ways from its first day:

- **Developers speak it.** On a development system a microphone waits at the side of the window
  ([Commentary](https://govengers.github.io/ui/ui/blocks/Commentary)). Walk through the application, talk, and point: "this button is too small".
  The dev server puts the voice, written down, and what you pointed at into `.feedback/`; your agent does the quick fixes at once and lists what is
  larger. The words need a key in `OPENROUTER_API_KEY`, or a server of your own. In production it is off, or there for administrators.
- **The people who use it write it**, with "Send feedback" in the menu of their account, and administrators read it in the application.

The same microphone is on every page of `just demo`, for feedback on this collection.

## In this repository

| | |
|-|-|
| [INDEX.md](INDEX.md) | every piece in one line |
| `ui/`, `ui/blocks/`, `pages/` | the pieces: code, card, demo and tests in one folder |
| [patterns/](patterns/) | guides for one task: a list page, a form, live data, showing figures |
| `demo/` | the site and the sample applications |
| [workbooks/](workbooks/), [skills/](skills/) | what an agent follows, here and in a project |
| [docs/design.md](docs/design.md), [MANIFESTO.md](MANIFESTO.md) | why it is as it is |
| [CLAUDE.md](CLAUDE.md) | the rules for working on it |

```sh
bun install     # Bun 1.4.4 or later; the pipeline runs 1.5.0
just demo       # the site while you work, http://localhost:5173
just test       # one to three minutes; bun test ui/Table while you work
just site       # as it is published, with the files for agents, http://127.0.0.1:4173/ui/
just ci         # everything the pipeline runs
```

Apache-2.0. Icons from [Lucide](https://lucide.dev) (ISC), fonts under the OFL, each with its licence beside it.
