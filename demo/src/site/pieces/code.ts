// Code as the build made it, HTML with a class per token, and the code the controls of a stage write
// in the browser, which gets its classes here because it is written from parts.
import type { Attribute, PageExample, PageProp, Target } from './types'

const signs: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' }
/** What stands on the clipboard: the text of coloured code. */
export const textOf = (html: string): string => html.replace(/<[^>]+>/g, '').replace(/&(?:amp|lt|gt|quot);/g, sign => signs[sign]!)
export const escape = (text: string): string => text.replace(/[&<>"]/g, sign => Object.keys(signs).find(key => signs[key] === sign)!)

/** A cell of a card's table in its parts: all of it is code, unless marks in it say which words are ("those of `step`"). */
export const partsOf = (cell: string): { text: string; code: boolean }[] =>
  cell.includes('`') ? cell.split('`').map((text, index) => ({ text, code: index % 2 === 1 })).filter(({ text }) => text !== '') : [{ text: cell, code: true }]

export const kebab = (name: string): string => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
export const camel = (name: string): string => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

/** Every line in an element of its own that knows how far it is set in: where it is too long for the box, it goes on below its own beginning (code.css). */
export const inLines = (html: string): string => html.split('\n').map(line => `<span class="line" style="--in: ${/^ */.exec(textOf(line))![0].length}">${line}\n</span>`).join('')

/** An example as one file, ready to paste. */
export function wholeOf(example: Pick<PageExample, 'template' | 'script' | 'style'>, template = example.template): string {
  const inside = template.split('\n').map(line => (line ? `  ${line}` : line)).join('\n')
  const tag = (open: string, name: string, close: string): string => `<i class="p">${open}</i><i class="t">${name}</i><i class="p">${close}</i>`
  return [example.script, `${tag('&lt;', 'template', '&gt;')}\n${inside}\n${tag('&lt;/', 'template', '&gt;')}`, example.style].filter(Boolean).join('\n\n')
}

/** The command for an example that is built with more pieces than its own: `node copy.mjs Button Card submit`. */
export const commandFor = (name: string, { also }: Pick<PageExample, 'also'>): string | undefined => (also.length > 0 ? `node copy.mjs ${[name, ...also].join(' ')}` : undefined)

/** What an example expects of the application around it, as this site has it: a toast shows only where its host stands. */
export function aroundOf({ script }: Pick<PageExample, 'script'>): string | undefined {
  const text = textOf(script ?? '')
  if (/\buseUndo\b/.test(text)) return 'Undo needs provideUndo() once at the root and <Toast /> once in the frame of the application.'
  return /from '[^']*\/toast'|\bprovideUndo\b/i.test(text) ? 'Toasts need <Toast /> once in the frame of the application.' : undefined
}
/** The whole file as it goes on the clipboard: what it needs beside it stands on top, where whoever pastes it reads it. */
export function pastedOf(name: string, example: PageExample, template = example.template): string {
  const command = commandFor(name, example)
  const first = [command && `Its imports come with: ${command}`, aroundOf(example)].filter(Boolean).join('\n     ')
  return `${first ? `&lt;!-- ${escape(first)} --&gt;\n` : ''}${wholeOf(example, template)}`
}

/** One prop as somebody writes it: `variant="ghost"`, `block`, `:rows="5"`. */
function written(name: string, value: unknown): { text: string; html: string } {
  const own = kebab(name)
  if (value === true) return { text: own, html: `<i class="a">${own}</i>` }
  const [mark, said] = typeof value === 'string' ? ['', value.replaceAll('"', '&quot;')] : [':', String(value)]
  return { text: `${mark}${own}="${said}"`, html: `<i class="p">${mark}</i><i class="a">${own}</i><i class="p">=</i><i class="s">&quot;${escape(said)}&quot;</i>` }
}

/** What was chosen, for the text an agent gets: no words of the example, and nothing that comes and goes while the piece is in use. */
export function chosenIn(set: Readonly<Record<string, unknown>>, props: readonly PageProp[]): string {
  const comes = ['loading', 'done', 'disabled', 'busy', 'open', 'error']
  return props.filter(({ name, kind, values, default: usual }) => name in set && !comes.includes(name) && ['enum', 'boolean', 'number'].includes(kind) && (kind !== 'enum' || values?.includes(String(set[name]))) && (kind !== 'number' || typeof set[name] === 'number') && (kind !== 'boolean' || typeof set[name] === 'boolean') && String(set[name]) !== (usual ?? 'false'))
    .map(({ name }) => written(name, set[name]).text).join(' ')
}

/**
 * The template of the first example with the props set on its stage. A prop that says what is true
 * without it is left out; `last` is the one just changed, which lights up.
 */
export function rewrite(target: Target, set: Readonly<Record<string, unknown>>, props: readonly PageProp[], last?: string): string {
  const usual = new Map(props.map(prop => [prop.name, prop.default]))
  const said = (name: string): { text: string; html: string }[] => {
    const value = set[name]
    if (value === undefined || value === '' || String(value) === (usual.get(name) ?? (value === false ? 'false' : undefined))) return []
    const one = written(name, value)
    return [{ ...one, html: name === last ? `<span class="new">${one.html}</span>` : one.html }]
  }
  const kept = target.attributes.flatMap((attribute: Attribute) => (camel(attribute.name) in set ? said(camel(attribute.name)) : [attribute]))
  const added = Object.keys(set).filter(name => !target.attributes.some(attribute => camel(attribute.name) === name)).flatMap(said)
  const all = [...kept, ...added]
  const lines = target.lines || all.reduce((sum, { text }) => sum + text.length + 1, target.indent.length + target.tag.length) > 96
  const between = lines ? `\n${target.indent}  ` : ' '
  const own = lines ? `\n${target.indent}` : target.empty ? ' ' : ''
  return `${target.before}<i class="p">&lt;</i><i class="t">${target.tag}</i>${all.map(({ html }) => between + html).join('')}${all.length > 0 || target.empty ? own : ''}<i class="p">${target.empty ? '/' : ''}&gt;</i>${target.after}`
}
