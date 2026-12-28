// useLineEdits: what can be done to the lines, all of it on the array the page holds. What takes
// something away or moves much at once is one step that can be taken back.
import { getCurrentInstance, nextTick, onBeforeUnmount, reactive, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from '../../changed'
import { rememberFocus } from '../../focus'
import { fold } from '../../listbox'
import { toast } from '../../Toast/toast'
import { useUndo, type Undo } from '../../undo'
import type { LineSettings } from './context'
import { isBlank, lineId, type Line, type LineErrors, type LineField, type LineOption } from './lines'
import { fitTable, readersOf, type PastedLine } from './paste'

export interface LineEdits {
  /** The id the empty row after the last line has, and the next line will have. */
  next: Ref<string>
  /** What was pasted and could not be read, by line and column. */
  marks: Record<string, LineErrors>
  /** The last thing done was one step and no typing: Ctrl or Cmd and Z means it, also in a field. */
  stepped: Ref<'done' | 'undone' | undefined>
  put: (id: string, patch: Partial<Line>) => void
  pick: (id: string, option: LineOption) => void
  /** A new line after another one, or at the end; answers its id. */
  add: (line?: Partial<Line>, after?: string) => string
  duplicate: (id: string) => string | undefined
  remove: (id: string) => void
  /** To a place among the lines, counted without the line itself. */
  move: (id: string, to: number, asStep?: boolean) => boolean
  /** An empty line goes when somebody leaves it. */
  leave: (id: string) => void
  paste: (rows: readonly string[][], id: string, field: LineField) => Promise<{ id: string; field: LineField } | undefined>
  nameOf: (line: Line) => string
  undo: () => void
  redo: () => void
}

/** As long as the history of the application offers it, in ms. */
const offered = 10_000

export function useLineEdits(source: { lines: () => readonly Line[]; settings: LineSettings; fields: () => readonly LineField[]; digits: () => number; title: (field: LineField) => string; /** Right before rows get new places because somebody did that. */ slide: () => void; emit: (lines: Line[]) => void }): LineEdits {
  const { t, locale } = useI18n()
  const { settings, slide } = source
  const instance = getCurrentInstance()
  let history: Undo | undefined
  // An application without a history still has its toast.
  try { history = useUndo() } catch { history = undefined }

  /** The lines of this moment, also before the page has drawn them: two changes can come in one. */
  let now = source.lines()
  watch(source.lines, (lines) => (now = lines), { flush: 'sync' })
  function set(lines: readonly Line[]): void {
    now = lines
    source.emit([...lines])
    // The page may keep its own.
    void nextTick(() => (now = source.lines()))
  }
  const at = (id: string): number => now.findIndex((line) => line.id === id)

  const next = ref(lineId())
  const stepped = ref<'done' | 'undone'>()
  const marks = reactive<LineEdits['marks']>({})

  const nameOf = (line: Line): string => {
    const words = line.text.trim().split('\n')[0]!
    const number = now.filter((each) => !each.kind).indexOf(line) + 1
    return words === '' ? (line.kind === 'discount' ? t('ui.lineDiscount') : number > 0 ? t('ui.line', { n: number }) : t('ui.lineText')) : words.length > 48 ? `${words.slice(0, 47).trimEnd()}…` : words
  }

  // ---- Steps: act() does it and answers the way back ----
  function step(text: string, act: () => () => void): void {
    const forth = (): (() => void) => {
      slide()
      stepped.value = 'done'
      return act()
    }
    const back = (way: () => void): void => {
      // They were left meanwhile: nobody would see it, and the page may hold others by now.
      if (instance?.isUnmounted) throw Object.assign(new Error(t('ui.linesLeft')), { status: 410 })
      const focus = rememberFocus()
      slide()
      way()
      stepped.value = 'undone'
      void nextTick(focus)
    }
    if (history) return void history.change({ text, do: forth, undo: back })
    const focus = rememberFocus()
    let way = own(forth)
    void nextTick(focus)
    again = () => own(() => (way = forth()))
    takeBack = () => own(() => back(way))
    toast({ key: 'undo', message: text, duration: offered, action: { label: t('ui.undo'), run: () => takeBack?.() } })
  }
  let takeBack: (() => void) | undefined
  let again: (() => void) | undefined
  onBeforeUnmount(() => (takeBack = again = undefined))

  // ---- One line ----
  /** What a new line starts with: unit and tax go on from the line before it. */
  function fresh(before: Line | undefined): Omit<Line, 'id'> {
    const { units, taxes, defaults } = settings
    return {
      text: '', quantity: 1, price: null, ...(units?.[0] && { unit: String(units[0].value) }), ...(taxes?.[0] && { tax: taxes[0].value }),
      ...defaults, ...(before?.unit !== undefined && { unit: before.unit }), ...(before?.tax !== undefined && { tax: before.tax }),
    }
  }
  const itemBefore = (index: number, lines = now): Line | undefined => lines.slice(0, index).reverse().find((line) => !line.kind)
  const insert = (index: number, line: Line): Line[] => [...now.slice(0, index), line, ...now.slice(index)]

  function put(id: string, patch: Partial<Line>): void {
    if (marks[id]) for (const field of Object.keys(patch)) delete marks[id][field as LineField]
    if (at(id) >= 0) return set(now.map((line) => (line.id === id ? { ...line, ...patch } : line)))
    if (id !== next.value) return
    next.value = lineId()
    set([...now, { ...fresh(itemBefore(now.length)), ...patch, id }])
  }
  const brought = (option: LineOption): Partial<Line> => ({
    item: option.value, text: option.text ?? option.label,
    ...(option.unit !== undefined && { unit: option.unit }), ...(option.price !== undefined && { price: option.price }), ...(option.tax !== undefined && { tax: option.tax }),
  })
  const pick = (id: string, option: LineOption): void => put(id, brought(option))

  function add(line: Partial<Line> = {}, after?: string): string {
    const index = after === undefined ? now.length : at(after) + 1
    const id = lineId()
    slide()
    set(insert(index, line.kind ? { text: '', ...line, id } : { ...fresh(itemBefore(index)), ...line, id }))
    return id
  }
  function duplicate(id: string): string | undefined {
    const line = now[at(id)]
    return line && add({ ...line }, id)
  }
  function remove(id: string): void {
    const line = now[at(id)]
    if (!line) return
    step(t('ui.lineDeleted', { line: nameOf(line) }), () => {
      const index = at(id)
      const was = now[index]
      if (!was) return () => undefined
      set(now.filter((each) => each.id !== id))
      return () => set(insert(Math.min(index, now.length), was))
    })
  }
  function move(id: string, to: number, asStep = true): boolean {
    const from = at(id)
    if (from < 0 || to === from || to < 0 || to >= now.length) return false
    const put = (index: number): void => {
      const line = now[at(id)]
      if (!line) return
      const others = now.filter((each) => each.id !== id)
      set([...others.slice(0, index), line, ...others.slice(index)])
    }
    if (asStep) {
      step(t('ui.cardMoved', { card: nameOf(now[from]!), where: t('ui.dragPosition', { n: to + 1, total: now.length }) }), () => {
        const was = at(id)
        put(to)
        return () => put(was)
      })
    } else {
      stepped.value = undefined
      slide()
      own(() => put(to))
    }
    return true
  }
  function leave(id: string): void {
    const line = now[at(id)]
    if (!line || !isBlank(line) || Object.keys(marks[id] ?? {}).length > 0) return
    slide()
    set(now.filter((each) => each.id !== id))
  }

  // ---- Many cells at once ----
  /** The one article a pasted text names, by its label, its number (`hint`) or its value. */
  async function find(text: string): Promise<LineOption | undefined> {
    const names = ({ label, hint, value }: LineOption): boolean => [label, hint, String(value)].some((name) => name !== undefined && fold(name.trim()) === fold(text.trim()))
    const options = settings.search ? await settings.search(text, new AbortController().signal).then((found) => found.options as LineOption[], () => []) : settings.items ?? []
    const [found, ...others] = options.filter(names)
    return others.length > 0 ? undefined : found
  }

  async function paste(rows: readonly string[][], id: string, field: LineField): Promise<{ id: string; field: LineField } | undefined> {
    const fields = source.fields()
    const readers = readersOf({ fields: fields.slice(fields.indexOf(field)), locale: locale.value, digits: source.digits(), units: settings.units ?? [], taxes: settings.taxes ?? [], title: source.title })
    let table = fitTable(rows, readers, t('ui.lineAmount'))
    const looks = settings.items !== undefined || settings.search !== undefined
    if (looks) {
      const found = await Promise.all(table.map(({ patch }) => (patch.text ? find(patch.text) : undefined)))
      table = table.map(({ patch, wrong }, index): PastedLine => {
        const option = found[index]
        // What the table says about price and unit counts more than what the list says.
        if (option) return { patch: { ...brought(option), ...patch, text: option.text ?? option.label }, wrong }
        if (!settings.itemsOnly || patch.text === undefined) return { patch: patch.text === undefined ? patch : { ...patch, item: null }, wrong }
        return { patch: { ...patch, item: null }, wrong: { ...wrong, text: patch.text } }
      })
    }
    if (table.length === 0) return undefined
    const onto = at(id) >= 0
    // Made once: done again after an undo, the lines are the same ones.
    const ids = table.map((_, index) => (index === 0 && !onto ? next.value : lineId()))
    if (!onto) next.value = lineId()
    const doubts = table.reduce((sum, { wrong }) => sum + Object.keys(wrong).length, 0)
    const said = t('ui.linesPasted', { n: table.length }, table.length) + (doubts > 0 ? `, ${t('ui.linesCheck', { n: doubts }, doubts)}` : '')
    let first: { id: string; field: LineField } | undefined
    step(said, () => {
      const start = onto ? at(id) : now.length
      const lines = [...now]
      const before: Line[] = []
      const added: string[] = []
      first = undefined
      table.forEach(({ patch, wrong }, index) => {
        const there = lines[start + index]
        const over = onto && there !== undefined && !there.kind && added.length === 0
        // What could not be read is empty: a 1 that nobody wrote would count.
        const empty = Object.fromEntries(Object.keys(wrong).map((of) => [of, of === 'unit' || of === 'tax' ? undefined : of === 'text' ? '' : null]))
        const line = { ...(over ? there : fresh(itemBefore(start + index, lines))), ...patch, ...empty, id: over ? there.id : ids[index]! }
        if (over) before.push(there)
        else added.push(line.id)
        lines.splice(start + index, over ? 1 : 0, line)
        const texts = Object.entries(wrong) as [LineField, string][]
        if (texts.length === 0) return void delete marks[line.id]
        marks[line.id] = Object.fromEntries(texts.map(([of, text]) => [of, t(of === 'text' ? 'ui.lineNotListed' : 'ui.lineUnread', { text })]))
        first ??= { id: line.id, field: texts[0]![0] }
      })
      set(lines)
      return () => set(now.filter((line) => !added.includes(line.id)).map((line) => before.find((was) => was.id === line.id) ?? line))
    })
    return first
  }

  return {
    next, marks, stepped, put, pick, add, duplicate, remove, move, leave, paste, nameOf,
    undo: () => (history ? void history.undo() : takeBack?.()),
    redo: () => (history ? void history.redo() : again?.()),
  }
}
