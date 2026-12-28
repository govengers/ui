// What a copy adds to files the project already has and may have changed: the tokens its
// stylesheet lacks, the texts its messages lack, the line of the piece in its index. Nothing that
// is there is touched.

export interface Texts { [key: string]: { en: string; de: string } }

/** The rules of a stylesheet that declare tokens, each with the at-rule around it. */
function tokenRules(css: string): { around: string; selector: string; declarations: Map<string, string> }[] {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: { around: string; selector: string; declarations: Map<string, string> }[] = []
  const read = (text: string, around: string): void => {
    for (const [, selector = '', body = ''] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const declarations = new Map([...body.matchAll(/(--ui-[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name!, value!.replace(/\s+/g, ' ').trim()]))
      if (declarations.size > 0) rules.push({ around, selector: selector.trim(), declarations })
    }
  }
  const outside = bare.replace(/(@[^{}]+)\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g, (_, around: string, body: string) => { read(body, around.trim()); return '' })
  read(outside, '')
  return rules
}

/** The project's tokens.css with what it lacks of `names`, and what those are made of, taken from the collection's. */
export function withTokens(project: string, collection: string, names: readonly string[]): { css: string; added: string[] } {
  const there = new Set(tokenRules(project).flatMap(({ declarations }) => [...declarations.keys()]))
  const rules = tokenRules(collection)
  const added: string[] = []
  const open = [...names]
  for (let name = open.shift(); name !== undefined; name = open.shift()) {
    const values = rules.flatMap(({ declarations }) => declarations.get(name!) ?? [])
    if (there.has(name) || added.includes(name) || values.length === 0) continue
    added.push(name)
    open.push(...values.flatMap(value => value.match(/--ui-[\w-]+/g) ?? []))
  }
  if (added.length === 0) return { css: project, added }
  const blocks = rules.flatMap(({ around, selector, declarations }) => {
    const lines = [...declarations].filter(([name]) => added.includes(name)).map(([name, value]) => `  ${name}: ${value};`)
    const rule = `${selector} {\n${lines.join('\n')}\n}`
    return lines.length === 0 ? [] : [around === '' ? rule : `${around} {\n${rule.replace(/^/gm, '  ')}\n}`]
  })
  return { css: `${project.trimEnd()}\n\n/* Added with a later copy from govengers/ui. */\n${blocks.join('\n')}\n`, added: added.sort() }
}

/** The project's messages.ts with the texts it lacks, in every language it has, at the end of each `ui` block. */
export function withTexts(project: string, texts: Texts): { ts: string; added: string[] } {
  const added = new Set<string>()
  const ts = project.replace(/(\n {2}(\w+): \{\n {4}ui: \{\n)([\s\S]*?)(\n {4}\})/g, (whole, head: string, language: string, body: string, end: string) => {
    const lines = Object.entries(texts).filter(([key]) => !new RegExp(`^\\s*${key.replace('ui.', '')}:`, 'm').test(body)).map(([key, text]) => {
      added.add(key)
      return `      ${key.replace('ui.', '')}: ${quoted(language === 'de' ? text.de : text.en)},`
    })
    return lines.length === 0 ? whole : `${head}${[body, ...lines].join('\n')}${end}`
  })
  return { ts, added: [...added].sort() }
}

const quoted = (text: string): string => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`

export interface IndexRow { name: string; tier: string; commit: string; words: string }
const tableHead = '| Name | Tier | Commit | Words for it |\n|------|------|--------|--------------|\n'
const indexHead = `# What is in here\n\nCopied from govengers/ui and this project's own since then. A piece you write yourself gets a line too.\n\n${tableHead}`

/** `src/ui/INDEX.md` with these pieces, sorted by tier and name; a line somebody wrote stays, and so does what stands around the table. */
export function withIndex(project: string, rows: readonly IndexRow[]): string {
  const table = /^\| Name \|.*\n\|[- |:]+\|(?:\n|$)((?:\|.*(?:\n|$))*)/m.exec(project)
  const before = table ? project.slice(0, table.index + table[0].length - table[1]!.length) : project.trim() === '' ? indexHead : `${project.trimEnd()}\n\n${tableHead}`
  const after = table ? project.slice(table.index + table[0].length) : ''
  const lines = new Map([...(table?.[1] ?? '').matchAll(/^\| ([^|]+?) \|.*$/gm)].map(([line, name]) => [name!.replace(/`/g, ''), line]))
  for (const { name, tier, commit, words } of rows) lines.set(name, `| ${name} | ${tier} | ${commit} | ${words} |`)
  const tierOf = (line: string): string => line.split('|')[2]!.trim()
  return `${before}${[...lines].sort(([a, one], [b, two]) => tierOf(one).localeCompare(tierOf(two)) || a.localeCompare(b)).map(([, line]) => line).join('\n')}\n${after}`
}
