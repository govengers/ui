// What somebody asks an agent for, the text that says it, and what the agent reads and runs then.
// Every address is a file this site publishes (scripts/site.ts).
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { pieces } from 'virtual:catalog'
import { pages } from 'virtual:previews'
import type { ListOption } from '../../../../ui/listbox'
import { formatBytes } from '../../../../ui/format'
import { looks } from '../../looks'
import { samples } from '../../samples'
import { applicationPrompt, copied, lookPrompt, piecePrompt, startPrompt } from '../files/prompts'
import type { CopyStep } from '../pieces/types'

export type Kind = 'collection' | 'look' | 'page' | 'piece' | 'app'
/** One thing the agent does, with the file that shows it. */
export interface Step { does: string; file: string; run?: string }

export const kinds: readonly { value: Kind; label: string; of?: string }[] = [
  { value: 'collection', label: 'Use the collection' },
  { value: 'look', label: 'Set a project up', of: 'Look' },
  { value: 'page', label: 'Build a page', of: 'Page recipe' },
  { value: 'piece', label: 'Copy a piece', of: 'Piece' },
  { value: 'app', label: 'Build something like a sample', of: 'Application' },
]

const titleOf = (preset: string): string => preset.charAt(0).toUpperCase() + preset.slice(1)
const entries = (folder: string): ListOption[] => pieces.filter(({ to }) => to.startsWith(folder) && pages[to.slice(1)]).map(({ to, name, line }) => ({ value: to.slice(1), label: name, hint: line }))
export const choices: Record<Kind, ListOption[]> = {
  collection: [],
  look: looks.map(({ preset, suits }) => ({ value: preset, label: titleOf(preset), hint: suits })),
  page: entries('/pages/'),
  piece: entries('/ui/').filter(({ value }) => /\/[A-Z]\w+$/.test(String(value))),
  app: samples.map(({ id, name, job }) => ({ value: id, label: name, hint: job })),
}
export const firsts: Record<Kind, string> = { collection: '', look: 'ledger', page: 'pages/ListPage', piece: 'ui/blocks/FileUpload', app: samples[0]!.id }

/** "12 files, 40 kB: Table and the 9 pieces it needs", as soon as the list of them is here. */
export function written(name: string, copy: readonly CopyStep[] | undefined): string {
  if (!copy) return `${name} and what it needs`
  const files = copy.flatMap((step) => step.files)
  const along = copy.length - 1
  return `${files.length} files, ${formatBytes(files.reduce((sum, { bytes }) => sum + bytes, 0), 'en')}: ${name}${along > 0 ? ` and the ${along === 1 ? 'one piece' : `${along} pieces`} it needs` : ''}`
}

export function useTask(kind: Ref<Kind>, choice: Ref<string>): { prompt: ComputedRef<string>; steps: ComputedRef<Step[]> } {
  // The copy order of a piece comes with its page, which is loaded once somebody asks for the piece.
  const order = ref<{ of: string; copy: CopyStep[] }>()
  watch([kind, choice], async ([wanted, path]) => {
    if (wanted !== 'piece' && wanted !== 'page') return
    // Without it both texts say less, and stay true.
    const found = await pages[path]?.().catch(() => undefined)
    if (found && choice.value === path) order.value = { of: path, copy: found.piece.copy }
  }, { immediate: true })
  const copy = computed(() => (order.value?.of === choice.value ? order.value.copy : undefined))
  const name = computed(() => choice.value.split('/').at(-1)!)
  const sample = computed(() => samples.find(({ id }) => id === choice.value) ?? samples[0]!)

  const prompt = computed(() => {
    if (kind.value === 'collection') return startPrompt()
    if (kind.value === 'look') return lookPrompt(choice.value)
    if (kind.value === 'app') return applicationPrompt(sample.value)
    return piecePrompt({ name: name.value, path: choice.value, order: copy.value?.map((step) => step.name) })
  })
  const steps = computed<Step[]>(() => {
    const start = (preset: string): Step => ({ does: 'It fetches one readable file for Bun, without dependencies, and sets the project up with it.', run: `bun copy.ts start ${preset} --name "…"`, file: 'copy.ts' })
    if (kind.value === 'collection') return [
      { does: 'It reads one list: every piece in a line, how to copy, and what is not here.', file: 'llms.txt' },
      { does: 'It reads the page of a piece before it uses the piece: when to take it, props, slots, events, an example.', file: 'ui/Button.md' },
      { does: 'It copies with one command, which brings along what the pieces need, here two of them.', run: 'bun copy.ts Button Table', file: 'copy.ts' },
    ]
    if (kind.value === 'look') return [
      { does: `It reads what ${titleOf(choice.value)} is for: its frame, its start page, its colours with their measured contrast.`, file: `looks/${choice.value}.md` },
      { ...start(choice.value), does: `${start(choice.value).does} A project that uses the collection already changes its look alone, with \`look ${choice.value}\`.` },
      { does: 'That writes the frame, the look with its letters, the rules and a first page. Then it starts the application and looks at it, light and dark, wide and narrow.', file: 'r/project-prototype.json' },
    ]
    if (kind.value === 'app') return [
      { does: `It asks what your product is called, who uses it and what is different there. Then it reads how ${sample.value.name} is made: its views, the pieces behind each, its data.`, file: `apps/${sample.value.id}.md` },
      start(sample.value.look),
      { does: 'Then it builds one view after the other, the start view first.', file: '.well-known/agent-skills/govengers-ui/SKILL.md' },
    ]
    return [
      { does: `It reads the page of ${name.value}: when to take it, props, slots, events and common mistakes.`, file: `${choice.value}.md` },
      { does: 'It fetches one readable file for Bun, without dependencies, and copies with it.', run: `bun copy.ts ${copied(name.value)}`, file: 'copy.ts' },
      { does: `That writes ${written(name.value, copy.value)}. The first piece also brings the tokens, the base styles, the movements and the texts, 4 files more. Files that are there stay as they are; tokens and texts that are missing are added to them.`, file: `r/${name.value}.json` },
    ]
  })
  return { prompt, steps }
}

const suits = (kind: Kind, choice: unknown): choice is string => choices[kind].some(({ value }) => value === choice)
/** What the address asks for, or something to begin with: `look` is the one on the screen. */
export function askedFor(query: { for?: unknown; with?: unknown }, look: string): { kind: Kind; choice: string; missing?: string } {
  const kind = kinds.find(({ value }) => value === query.for)?.value ?? 'collection'
  if (suits(kind, query.with)) return { kind, choice: query.with }
  // An old link: whoever sent it meant something else than what stands here now, and is told so.
  const missing = kind !== 'collection' && typeof query.with === 'string' ? query.with.split('/').at(-1) : undefined
  return { kind, choice: kind === 'look' ? look : firsts[kind], ...(missing ? { missing } : {}) }
}
