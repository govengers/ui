// `commentary.md`: what was said, and in it, at the word it belongs to, what was pointed at and pressed;
// behind it every thing with the place it has in the code. One text an agent reads from top to bottom.
import { relative } from 'node:path'
import type { Happened, Recording, Target } from '../types'
import type { Transcript, Word } from './transcribe'

/** A breath this long, in ms, ends a sentence that has no full stop. */
const breath = 1200
const longest = 40
/** A pointer on its way rests, too: shorter ones say nothing. */
const rested = 300

export interface Sentence { at: number; until: number; words: Word[] }

export function sentences(words: readonly Word[]): Sentence[] {
  const found: Sentence[] = []
  for (const word of words) {
    const last = found.at(-1)
    const before = last?.words.at(-1)
    const goesOn = last && before && word.at - before.until < breath && last.words.length < longest && !/[.!?…]["»“”)]?$/.test(before.word)
    if (goesOn) { last.words.push(word); last.until = word.until } else found.push({ at: word.at, until: word.until, words: [word] })
  }
  return found
}

export const clockOf = (ms: number): string => { const all = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}` }

const nameOf = ({ role, name, text }: Target): string => `${role}${name ? ` "${name}"` : ''}${text ? ` at "${text}"` : ''}`

/** What stands between the words. Undefined: it says nothing by itself. */
function noteOf(event: Happened, targets: readonly Target[]): string | undefined {
  const thing = (at: number): string => { const target = targets[at]; return target ? `#${at + 1} ${nameOf(target)}` : `#${at + 1}` }
  switch (event.kind) {
    case 'over': return event.until - event.at < rested ? undefined : `over ${thing(event.on)}`
    case 'press': return `${event.by === 'menu' ? 'RIGHT CLICK ON' : 'PRESSED'} ${thing(event.on)}${event.by === 'keys' ? ' by keyboard' : ''}`
    case 'point': return `POINTED AT ${thing(event.on)}`
    case 'mark': return `MARKED${event.on === undefined ? '' : ` ${thing(event.on)}`}`
    case 'drag': return `DRAGGED ${thing(event.on)} to ${thing(event.to)}`
    case 'type': return `typed into ${thing(event.on)}`
    case 'select': return `selected the text "${event.text}" in ${thing(event.on)}`
    case 'key': return /^(Tab|Shift\+Tab|Arrow|Backspace|Delete)/.test(event.keys) ? undefined : `key ${event.keys}`
    case 'scroll': return `scrolled${event.on === undefined ? '' : ` ${thing(event.on)}`} to ${Math.round(event.to * 100)} %`
    case 'size': return `window ${event.width} x ${event.height}`
    case 'look': return `${event.name}="${event.value}"`
    case 'problem': return `PROBLEM ${event.text.split('\n')[0]!.slice(0, 200)}`
    case 'picture': return event.file
    case 'page': return undefined
  }
}

const pageOf = (event: Extract<Happened, { kind: 'page' }>): string => {
  const { pathname, search, hash } = new URL(event.address)
  return `${pathname}${search}${hash}${event.page ? `, page \`${event.page}\`` : ''}${event.title ? `, "${event.title}"` : ''}${event.frame ? ' (in a frame)' : ''}`
}

/** The words of a sentence with the notes between them: each before the word during which it was done. */
function withNotes(words: readonly Word[], notes: readonly { at: number; text: string }[]): string {
  const during = (at: number): number => words.findIndex(({ until }) => until > at)
  const beside = (index: number): string[] => notes.filter(({ at }) => during(at) === index).map(({ text }) => text)
  return [...words.flatMap(({ word }, index) => [...beside(index), word]), ...beside(-1)].join(' ')
}

export function timeline(recording: Recording, transcript: Transcript | undefined, root: string): string {
  const { events, targets, startedAt, length } = recording
  let window = ''
  const notes = events.flatMap((event) => {
    if (event.kind === 'size') { const same = window === `${event.width} ${event.height}`; window = `${event.width} ${event.height}`; if (same) return [] }
    const note = noteOf(event, targets); return note === undefined ? [] : [{ event, at: event.at, text: `[${note}]` }]
  })
  const free = new Set(notes)
  const said = sentences(transcript?.words ?? []).map(({ at, until, words }) => {
    // Somebody points a moment before they speak, and presses a moment after.
    const here = [...free].filter(({ event }) => (event.kind === 'over' ? event.at <= until && event.until >= at - 300 : event.at >= at - 300 && event.at <= until + 500))
    for (const note of here) free.delete(note)
    return { at, kind: 'said', text: `**${clockOf(at)}** ${withNotes(words, here)}` }
  })
  // After a pause and after a new page it says again where it is, and how large: once is enough.
  const known = new Map<string, string>()
  const isNew = (what: string, value: string): boolean => known.get(what) !== value && Boolean(known.set(what, value))
  const pages = events.flatMap((event) => (event.kind === 'page' && isNew(event.frame ? 'frame' : 'page', pageOf(event)) ? [{ at: event.at, kind: 'page', text: pageOf(event) }] : []))
  // What was done without a word stands together, as long as nobody speaks.
  const lines: { kind: string; text: string }[] = []
  for (const { at, kind, text } of [...pages, ...said, ...[...free].map((note) => ({ ...note, kind: 'done' }))].sort((a, b) => a.at - b.at)) {
    const last = lines.at(-1)
    if (kind === last?.kind && kind !== 'said') last.text += kind === 'page' ? `; ${text}` : ` ${text}`
    else lines.push({ kind, text: kind === 'page' ? `### ${clockOf(at)} ${text}` : kind === 'done' ? `${clockOf(at)} (without a word) ${text}` : text })
  }
  const used = new Set(notes.flatMap(({ event }) => [...('on' in event && event.on !== undefined ? [event.on] : []), ...(event.kind === 'drag' ? [event.to] : [])]))

  const date = new Date(startedAt)
  const two = (value: number): string => String(value).padStart(2, '0')
  const { origin } = new URL(events.find((event) => event.kind === 'page')?.address ?? 'http://unknown')
  return `# Commentary ${two(date.getDate())}.${two(date.getMonth() + 1)}.${date.getFullYear()} ${two(date.getHours())}:${two(date.getMinutes())}

${recording.app}${recording.build ? ` ${recording.build}` : ''} at ${origin}, ${clockOf(length)} min${transcript?.language ? `, spoken in \`${transcript.language}\`` : ''}, ${events.filter(({ kind }) => kind === 'picture').length} pictures.

Somebody used the application and said what they think of it. In brackets, at the word it was said with, stands what they did: \`over\` is where
the pointer rested, which may mean the thing or nothing; \`POINTED AT\`, \`MARKED\` and \`PRESSED\` were done on purpose. \`#3\` is the third thing in the list
at the end, with its place in the code. A picture has a ring where the pointer was. Names of parts may be misheard: the list has them as they are written.
${transcript ? '' : '\n**The words are missing: the voice is not written down yet.** `bun run commentary` does it with a key in `OPENROUTER_API_KEY`.\n'}
## What was said

${lines.map(({ text }) => text).join('\n\n')}

## The things

${[...used].sort((a, b) => a - b).flatMap((at) => (targets[at] ? [thingOf(targets[at], at, root)] : [])).join('\n')}
`
}

function thingOf(target: Target, at: number, root: string): string {
  const files = (target.sources ?? []).map((file) => (file.startsWith('/') || /^[a-z]:/i.test(file) ? relative(root, file) : file)).filter((file) => !file.includes('node_modules'))
  const [left, top, width, height] = target.box
  return [
    `- **#${at + 1}** ${nameOf(target)}`,
    [target.page && `page \`${target.page}\``, target.within && `in "${target.within}"`, target.action && `\`data-action="${target.action}"\``, target.field && `field \`${target.field}\``, target.pieces?.length && `pieces ${target.pieces.map((each) => `\`${each}\``).join(' ')}`, `${width} x ${height} px at ${left}, ${top}`].filter(Boolean).join(' · '),
    ...(files.length ? [`code, the innermost first: ${files.map((file) => `\`${file}\``).join(', ')}`] : []),
    `path \`${target.path}\``,
  ].join('\n  ')
}
