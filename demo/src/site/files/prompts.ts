// What a person copies on the site and pastes to a coding agent, one text per thing: a piece, a
// page recipe, a look, a sample application, the collection as a whole. Each works in a project
// that has never heard of this collection: it names an address to read and one command. The same
// texts stand in the published files (scripts/site.ts).

/** Where the collection is published; every address in a prompt begins with it. */
export const home = 'https://govengers.github.io/ui/'
export const repository = 'https://github.com/govengers/ui'

/** The address of a card's page below `home`, without an ending: `ui/Button`, `ui/blocks/Board`, `ui/format`, `patterns/building-a-form`. With `.md` it is the Markdown. */
export function addressOf(card: { path: string }): string {
  return card.path.replace(/\.md$/, '').replace(/([^/]+)\/\1$/, '$1')
}

const copyWith = (what: string): string => `Run \`curl -fsSO ${home}copy.ts\` (one readable file for Bun, no dependencies), then \`bun copy.ts ${what}\``

/** The recipes over one kind of record: copied under the name of the person's own. */
const renamed = new Set(['ListPage', 'DetailPage', 'Directory'])
/** What the copy command is given for a piece or a recipe. */
export const copied = (name: string): string => renamed.has(name) ? `${name} --as invoice,invoices` : name

/** "Icon, Popover and Tooltip" */
const named = (names: readonly string[]): string => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

/** For a piece or a page recipe. `order` is the copy order of its contract: what it needs first, itself last; without it the text says that there may be more. `set` is what was chosen on its page: `variant="ghost" block`. */
export function piecePrompt(piece: { name: string; path: string; order?: readonly string[] | undefined; set?: string | undefined }): string {
  const page = piece.path.startsWith('pages/')
  const others = piece.order?.filter(name => name !== piece.name) ?? []
  const along = !piece.order ? `${piece.name} and what it needs` : others.length === 0 ? piece.name : others.length > 8 ? `${piece.name} and the ${others.length} pieces it needs` : `${piece.name} and what it needs (${named(others)})`
  return [
    page
      ? `Build a page in this project from the recipe "${piece.name}" of govengers/ui.`
      : `Copy the piece "${piece.name}" of govengers/ui into this project and use it for what I write next.`,
    '',
    `1. Read ${home}${addressOf(piece)}.md. It is the contract: ${page ? 'what it shows, what to change in it ("When copying"), its states.' : 'props, slots, events, gotchas.'}`,
    `2. ${copyWith(copied(piece.name))}${renamed.has(piece.name) ? ', with the two words for my records,' : ''} in the folder with package.json. It writes ${along} to src/${page ? 'pages and src/ui' : 'ui'}, leaves alone what is already there, and prints what is left to do.`,
    `3. Keep the folders, the imports rely on them. Take colours, distances and times from the --ui-* tokens only.`,
    ...(piece.set ? [`4. I want it like this: ${piece.set}`] : []),
    '',
    `If docs/ui/workbooks/ exists here, follow ${page ? 'build-page' : 'copy-piece'}/CONTEXT.md in it instead. If I have not said where it belongs${page ? ' or what it shows' : ''}, ask.`,
  ].join('\n')
}

/** For a look: the project is set up in it, or changes to it. */
export function lookPrompt(preset: string): string {
  return [
    `Set this project up with govengers/ui in the look "${preset}".`,
    '',
    `1. Read ${home}looks/${preset}.md: what the look is for, its frame, its start page, its colours.`,
    `2. ${copyWith(`start ${preset} --name "<the product's name>"`)} in the project's folder; an empty one is fine. It writes the frame, the look with its letters, the rules and a first page, and prints what is left to do.`,
    `3. Do what it prints, start the application and look at it in light and dark, at 1280 and at 390 pixels.`,
    '',
    `If this project uses govengers/ui already (src/ui/INDEX.md is there), run \`bun copy.ts look ${preset}\` instead of 2 and do what it prints: only the look changes. Ask me for the product's name first, and for its first pages, if I have not said them.`,
  ].join('\n')
}

/** For a sample application: something of its kind, on the person's own data. */
export function applicationPrompt(sample: { id: string; name: string; job: string; look: string }): string {
  return [
    `Build an application like the sample "${sample.name}" of govengers/ui: ${sample.job}`,
    '',
    `1. Ask me what this product is called, who uses it and what differs from the sample.`,
    `2. Read ${home}apps/${sample.id}.md: its views, the pieces behind each, its data and where the source stands.`,
    `3. ${copyWith(`start ${sample.look} --name "<the product's name>"`)} in the project's folder, unless it uses govengers/ui already (src/ui/INDEX.md is there): then keep the look it has. An app that keeps its own frame and styles: ${home}patterns/adding-to-an-app-that-exists.md instead.`,
    `4. Build one view after the other, the start view first. Take the recipe or the pieces the page names; read the source of a view only when you build one like it. ${home}.well-known/agent-skills/govengers-ui/SKILL.md says how a page is built.`,
  ].join('\n')
}

/** For the collection as a whole. */
export function startPrompt(): string {
  return [
    `Use govengers/ui for the interface of this project: Vue 3 components, blocks and whole pages that are copied into it.`,
    '',
    `Read ${home}llms.txt first. It lists every piece in one line, says how to copy one and what is not there. Read the page of a piece before you use it. Do not install a component library and do not write colour values. Ask me when the look, the product's name or what a page shows is not clear.`,
  ].join('\n')
}
