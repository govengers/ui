// The pages that lead to others: llms.txt, the first thing an agent reads, and the lists of looks,
// patterns and sample applications.

import { addressOf, home, repository, startPrompt } from '../../demo/src/site/files/prompts'
import { groups, type Contract, type Group } from '../cards'
import { stillMissing } from '../not-here'
import { startPage } from '../../demo/src/looks'
import { isPiece, relative, type Collection } from './collection'
import { needsClient } from './pieces'

/** One read of an agent, in bytes: as much as INDEX.md may have, for it says the same with addresses. */
export const listBudget = 18 * 1024

const entry = (card: Contract, from: string): string => `- [${card.name}](${relative(from, `${addressOf(card)}.md`)})${card.livewire && isPiece(card) ? '*' : ''}: ${card.line}`

/**
 * Over its budget it says less, step by step, before it leaves out a piece: what is not here by its
 * names, with the answers in a file of their own; then the modules, which the pieces bring along, by theirs;
 * then the guides, whose lines stand in patterns.md too; then the modules without their links, which are all alike.
 */
export function llms(collection: Collection): string {
  const names = `${stillMissing(collection.cards).flatMap(({ words }) => words).join(', ')}. [What to take for each](not-here.md); \`bun copy.ts list <word>\` says it too.`
  const steps = [() => llmsWith(collection, notHereList(collection)), () => llmsWith(collection, names), () => llmsWith(collection, names, ['Modules']), () => llmsWith(collection, names, ['Modules', 'Patterns']), () => llmsWith(collection, names, ['Modules', 'Patterns'], true)]
  return steps.map(step => step()).find(text => Buffer.byteLength(text) <= listBudget) ?? steps.at(-1)!()
}

const notHereList = ({ cards }: Collection): string => stillMissing(cards).map(({ words, use }) => `- ${words.join(', ')}: ${use}`).join('\n')

export const notHereMarkdown = (collection: Collection): string => `# Not here, use this\n\n> What other collections have and this one has not, with what to take instead. Do not invent the component.\n\n${notHereList(collection)}\n`

/** Without a star, and yet not to be had without the client: `RangePicker`, for the type of a filter. */
const clientOnly = (collection: Collection): string => collection.cards.filter(card => isPiece(card) && !card.livewire && needsClient(collection, card)).map(({ name }) => name).join(', ').replace(/, (\w+)$/, ' and $1')

function llmsWith(collection: Collection, missing: string, short: readonly Group[] = [], bare = false): string {
  const { cards, looks, samples } = collection
  const pieces = cards.filter(isPiece)
  // As the start page counts: the modules come along with the pieces that need them.
  const count = (tier: string): number => pieces.filter(card => card.tier === tier && card.group !== 'Modules').length
  return `${[
    '# govengers/ui',
    `> Vue 3 and TypeScript for business applications: ${count('primitive') + count('layout')} components, ${count('block')} blocks and ${count('page')} whole pages, with ${pieces.filter(card => card.group === 'Modules').length} modules they share, that are copied into a project and are its own from then on. No npm package, no Tailwind. ${looks.length} looks, made of CSS custom properties \`--ui-*\` only.`,
    `Addresses here are relative to ${home}. Take something else for React, for marketing pages, or when a versioned package is required.`,
    '## How to use it',
    [
      `- Everything on one page, for an agent that builds with it: [the skill](.well-known/agent-skills/govengers-ui/SKILL.md).`,
      `- [copy.ts](copy.ts) copies, with [Bun](https://bun.sh). \`curl -fsSO ${home}copy.ts\` in the project, then \`bun copy.ts start <look>\` for a new project, \`bun copy.ts <Name...>\` for pieces with all they need, \`bun copy.ts --help\`. By hand: \`r/<Name>.json\` has the files, the order, the tokens and the texts, \`r/look-<look>.json\` the letters too.`,
      '- Read the page of a piece before you use it: when to take it, props, slots, events, gotchas. A name without its page is a guess.',
      `- Looks: [which one for what](looks.md): ${looks.map(look => look.preset).join(', ')}.`,
      `- Whole applications with their views and data: [the samples](apps.md): ${samples.map(({ id, name }) => (id === name.toLowerCase() ? name : `${name} (${id})`)).join(', ')}.`,
      `- \`*\` marks what works over a govengers/livewire server. Lists, calls and uploads also run [without one](patterns/working-without-a-backend.md); sign-in does not. ${clientOnly(collection)} take plain props, but import from its client: \`src/api/\` has to be there for them as well.`,
      '- The first piece for an app that exists: [three places to change](patterns/adding-to-an-app-that-exists.md), before you copy. Copies are there, but no `src/ui/copied.json`: [bring them up to date](patterns/updating-older-copies.md) first.',
    ].join('\n'),
    ...groups.flatMap(group => {
      const members = cards.filter(card => card.group === group)
      if (members.length === 0) return []
      const names = members.map(card => (bare && group === 'Modules' ? card.name : `[${card.name}](${addressOf(card)}.md)`)).join(', ')
      return [`## ${group}`, short.includes(group)
        ? group === 'Modules'
          ? `What several pieces share; copied with them, read when you write a piece of your own${bare ? ' (`ui/<name>.md`)' : ''}; \`tokens\` is the page of \`tokens.css\`, which every copy brings: ${names}.`
          : `One guide per task, [each in a line](patterns.md): ${names}.`
        : members.map(card => entry(card, 'llms.txt')).join('\n')]
    }),
    '## Not here, use this',
    missing,
    '## Optional',
    [
      '- [r/registry.json](r/registry.json): every item with other words for it, as data',
      `- [Source](${repository}): Apache-2.0, built from ${collection.commit}`,
    ].join('\n'),
  ].join('\n\n')}\n`
}

export function looksMarkdown({ looks }: Collection): string {
  return `${[
    '# Looks',
    '> Eight looks, each a design of its own: letters, frame, colours, shapes and movement. A product keeps one on all its pages.',
    ['| Look | For | Frame | Start page | Main list |', '| --- | --- | --- | --- | --- |', ...looks.map(look => `| [${look.preset}](looks/${look.preset}.md) | ${look.suits} | ${look.shell} | ${startPage(look)} | ${look.list} |`)].join('\n'),
    `Keep the look the person named. Else take the row whose second column fits the people who use the product, whole; of two that fit alike the person chooses. Compare them on one application: ${home}looks`,
    `\`bun copy.ts start <look>\` sets a project up in it. The product has a brand: the page of a look names the tokens its colour goes into, all of them together. [How to choose](patterns/choosing-a-look.md), with what each look asks of a page.`,
  ].join('\n\n')}\n`
}

export function patternsMarkdown({ cards }: Collection): string {
  return `${[
    '# Patterns',
    '> One guide per task that takes more than one piece: what goes where, in which states, and why.',
    cards.filter(card => !isPiece(card)).map(card => entry(card, 'patterns.md')).join('\n'),
  ].join('\n\n')}\n`
}

export function applicationsMarkdown({ samples }: Collection): string {
  return `${[
    '# Sample applications',
    '> Whole applications made of these pieces, with invented data that adds up. Open one, change its look, or read how a view is built.',
    samples.map(sample => `- [${sample.name}](apps/${sample.id}.md): ${sample.job} Opens in ${sample.look}: ${home}app/${sample.id}/`).join('\n'),
    'Each page says what every view shows, with which pieces and in which file, where one thing is done in it, and what data it stands on.',
  ].join('\n\n')}\n`
}

export function agentsMarkdown({ commit }: Collection): string {
  return `${[
    '# For coding agents',
    '> Every page of this site is also a Markdown file, and every piece a JSON file with its code. An agent needs no checkout.',
    '## Say this to your agent',
    `\`\`\`\n${startPrompt()}\n\`\`\``,
    '## What it reads',
    [
      '| Address | What |', '| --- | --- |',
      '| [llms.txt](llms.txt) | every piece in one line, the looks, the guides, and what is not here |',
      '| [not-here.md](not-here.md) | what to take for a piece that is not there |',
      '| [the skill](.well-known/agent-skills/govengers-ui/SKILL.md) | how to set up, copy, build a page and check it, on one page |',
      '| `ui/<Name>.md`, `ui/blocks/<Name>.md`, `pages/<Name>.md` | one piece: when to use it, props, slots, events, keys, gotchas, an example |',
      '| `patterns/<name>.md` | one task: a list page, a form, live data, a change that shows |',
      '| `looks/<look>.md`, `.json` | one look: what goes with it, its colours in both themes, the measured contrast |',
      '| `apps/<name>.md` | one sample application: views, pieces, data, source |',
      '| [checklist.md](checklist.md) | what a page is judged by, from the picture to the code, for who builds and who reviews |',
      '| `r/<Name>.json` | the files of one piece in shadcn\'s registry format, with copy order, tokens and texts |',
      '| [copy.ts](copy.ts) | one TypeScript file for Bun, without dependencies, that copies pieces and sets a project up |',
    ].join('\n'),
    '## What a new project has',
    '`bun copy.ts start <look>` writes, and never over a file that is there:',
    [
      '- `src/App.vue`, `main.ts`, `router.ts`, `pages/Home/`: the frame of the look, its areas, a first page',
      '- `src/ui/`: the pieces of the frame, tokens, letters, texts, and `INDEX.md`, the list of what was copied from where',
      '- Feedback: "Send feedback" in the menu of the account and the page `/feedback` where it is worked through; `src/feedback.ts` switches it off',
      '- `src/mock/data.ts`: the records and calls you write until there is a server; `src/api/` names them as a server would',
      '- `DESIGN.md`: the contract of the look; `AGENTS.md`: which task begins where; `docs/ui/`: the steps for a page, a copy, a review',
      '- `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `scripts/`: `bun run dev`, `check`, `lint`, `contrast` and `build` work after `bun install`',
      '- with `--livewire` in place of the data in the browser: sign-in, session, notifications, release notes. It runs once the generator of govengers/livewire has written `src/api/` from your server, and the server has the calls the command names',
    ].join('\n'),
    '## Keep the skill',
    `\`bunx skills add ${home.replace(/\/$/, '')}\` installs it for the agents that know skills, or put the file into \`.claude/skills/govengers-ui/SKILL.md\` or \`.agents/skills/govengers-ui/SKILL.md\` yourself.`,
    '## What it should not do',
    ['- Install a component library or import from this site.', '- Write a colour, a font or a time as a value instead of a `--ui-*` token.', '- Invent a piece or a prop. What is missing stands in not-here.md, with what to take.', '- Change the look of one page.'].join('\n'),
    `Built from commit ${commit}.`,
  ].join('\n\n')}\n`
}
