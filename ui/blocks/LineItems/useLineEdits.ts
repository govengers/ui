// useLineEdits: what can be done to the lines, all of it on the array the page holds, and every bit of it a
// step that can be taken back: a cell that was written, a line that was added, moved, deleted or pasted.
import { nextTick, reactive, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LineSettings } from './context'
import { isBlank, lineId, type Line, type LineErrors, type LineField, type LineOption } from './lines'
import { brought, layOver, liftOff, readLines } from './pasteLines'
import type { Step } from './trail'
import { useLineSteps } from './useLineSteps'

export interface LineEdits {
  /** The id the empty row after the last line has, and the next line will have. */
  next: Ref<string>
  /** What was pasted and could not be read, by line and column. */
  marks: Record<string, LineErrors>
  put: (id: string, patch: Partial<Line>) => void
  pick: (id: string, option: LineOption) => void
  /** A new line after another one, or at the end; answers its id. */
  add: (line?: Partial<Line>, after?: string) => string
  duplicate: (id: string) => string | undefined
  remove: (id: string) => void
  /** To a place among the lines, counted without the line itself. `quiet`: no toast, only said. */
  move: (id: string, to: number, quiet?: boolean) => boolean
  /** An empty line goes when somebody leaves it. */
  leave: (id: string) => void
  paste: (rows: readonly string[][], id: string, field: LineField) => Promise<{ id: string; field: LineField } | undefined>
  nameOf: (line: Line) => string
  /** The field was left: what is written there next is another step. */
  close: () => void
  /** The last step, back or again. False when there is none. */
  undo: () => boolean
  redo: () => boolean
}

/** What somebody writes in one field, and what it has become so far. */
interface Writing { id: string; field: string; after: Line; step: Step }

export interface EditSource {
  lines: () => readonly Line[]
  settings: LineSettings
  fields: () => readonly LineField[]
  digits: () => number
  title: (field: LineField) => string
  /** Right before rows get new places because somebody did that. */
  slide: () => void
  /** Where a step took place: the focus goes there, without a field to the one it is in now. */
  show: (id: string, field?: LineField) => void
  /** For assistive technology, what else is only to be seen. */
  say: (text: string) => void
  emit: (lines: Line[]) => void
}

const short = (text: string): string => (text.length > 48 ? `${text.slice(0, 47).trimEnd()}…` : text)

export function useLineEdits(source: EditSource): LineEdits {
  const { t, locale } = useI18n()
  const { settings } = source
  const steps = useLineSteps(source.slide, () => settings.readonly === true)

  /** The lines of this moment, also before the page has drawn them: two changes can come in one. */
  let now = source.lines()
  const at = (id: string): number => now.findIndex((line) => line.id === id)
  watch(source.lines, (lines) => {
    // Not one line of those before: it is another paper.
    if (lines.length + now.length > 0 && !lines.some(({ id }) => at(id) >= 0)) steps.renew()
    now = lines
  }, { flush: 'sync' })
  // Two papers without a line look the same: only the page knows that it is another one.
  watch(() => settings.of, steps.renew, { flush: 'sync' })
  function set(lines: readonly Line[]): void {
    now = lines
    source.emit([...lines])
    // The page may keep its own.
    void nextTick(() => (now = source.lines()))
  }

  const next = ref(lineId())
  const marks = reactive<LineEdits['marks']>({})

  const nameOf = (line: Line): string => {
    const words = line.text.trim().split('\n')[0]!
    const number = now.filter((each) => !each.kind).indexOf(line) + 1
    return words === '' ? (line.kind === 'discount' ? t('ui.lineDiscount') : number > 0 ? t('ui.line', { n: number }) : t('ui.lineText')) : short(words)
  }

  /** What a new line starts with: unit and tax go on from the line before it. */
  function fresh(index: number, lines: readonly Line[] = now): Omit<Line, 'id'> {
    const { units, taxes, defaults } = settings
    const before = lines.slice(0, index).reverse().find((line) => !line.kind)
    return {
      text: '', quantity: 1, price: null, ...(units?.[0] && { unit: String(units[0].value) }), ...(taxes?.[0] && { tax: taxes[0].value }),
      ...defaults, ...(before?.unit !== undefined && { unit: before.unit }), ...(before?.tax !== undefined && { tax: before.tax }),
    }
  }

  // ---- Putting in, taking out: each answers whether that changed anything ----
  const without = (id: string): Line[] => now.filter((line) => line.id !== id)
  function place(line: Line, index: number): boolean {
    if (at(line.id) >= 0) return false
    set([...now.slice(0, index), line, ...now.slice(index)])
    return true
  }
  function drop(id: string): boolean {
    if (at(id) < 0) return false
    set(without(id))
    return true
  }
  function putAt(id: string, index: number): boolean {
    const line = now[at(id)]
    if (!line || at(id) === index) return false
    const others = without(id)
    set([...others.slice(0, index), line, ...others.slice(index)])
    return true
  }

  // ---- Writing ----
  /** Lines that went empty when somebody left them: what stood there before can still come back. */
  const left = new Set<string>()
  /** The step that goes on while somebody writes in one field. */
  let writing: Writing | undefined
  /** `before` is what stood there, none when the first letter made the line. */
  function wrote(before: Line | undefined, after: Line, patch: Partial<Line>): void {
    const { id } = after
    const field = 'text' in patch ? 'text' : Object.keys(patch)[0]!
    if (writing?.id === id && writing.field === field && steps.last() === writing.step) return void (writing.after = after)
    const index = at(id)
    const turn = (from: Line, to: Line): boolean => {
      const line = now[at(id)]
      const keys = (Object.keys({ ...from, ...to }) as (keyof Line)[]).filter((key) => from[key] !== to[key])
      if (line ? keys.every((key) => line[key] === to[key]) : !left.delete(id)) return false
      const back = Object.fromEntries(keys.map((key) => [key, to[key]]))
      if (line) set(now.map((each) => (each === line ? { ...line, ...back } : each)))
      else place(to, index)
      source.show(id, after.kind === 'discount' && field !== 'text' ? 'quantity' : field as LineField)
      return true
    }
    const made = (there: boolean): boolean => {
      if (!(there ? place(mine.after, index) : drop(id))) return false
      source.show(there ? id : next.value, 'text')
      return true
    }
    const mine: Writing = { id, field, after, step: steps.quiet(
      () => (before ? turn(before, mine.after) : made(true)),
      () => (before ? turn(mine.after, before) : made(false)),
    ) }
    writing = mine
    steps.did(mine.step)
  }
  function put(id: string, patch: Partial<Line>): void {
    if (marks[id]) for (const field of Object.keys(patch)) delete marks[id][field as LineField]
    const before = now[at(id)]
    if (!before && id !== next.value) return
    if (before && (Object.keys(patch) as (keyof Line)[]).every((key) => (before[key] ?? null) === (patch[key] ?? null))) return
    const line: Line = { ...(before ?? fresh(now.length)), ...patch, id }
    if (!before) next.value = lineId()
    set(before ? now.map((each) => (each === before ? line : each)) : [...now, line])
    wrote(before, line, patch)
  }

  // ---- Whole lines ----
  /** What a line that was put in had by itself: with another quantity in it somebody has begun to write it. */
  const started = new Map<string, Line>()
  function add(line: Partial<Line> = {}, after?: string): string {
    const index = after === undefined ? now.length : at(after) + 1
    const made: Line = { ...(line.kind ? { text: '' } : fresh(index)), ...line, id: lineId() }
    const before = now[index - 1]?.id
    started.set(made.id, made)
    steps.quiet(() => place(made, index), () => {
      if (!drop(made.id)) return false
      if (before !== undefined) source.show(before)
      return true
    }).forth()
    return made.id
  }
  function duplicate(id: string): string | undefined {
    const line = now[at(id)]
    return line && add({ ...line }, id)
  }
  function remove(id: string): void {
    const line = now[at(id)]
    if (!line) return
    steps.loud(t('ui.lineDeleted', { line: nameOf(line) }), () => {
      const index = at(id)
      const was = now[index]
      drop(id)
      return () => void (was && place(was, index))
    })
  }
  function move(id: string, to: number, quiet = false): boolean {
    const from = at(id)
    if (from < 0 || to === from || to < 0 || to >= now.length) return false
    const text = t('ui.cardMoved', { card: nameOf(now[from]!), where: t('ui.dragPosition', { n: to + 1, total: now.length }) })
    if (quiet) {
      steps.quiet(() => putAt(id, to), () => {
        const did = putAt(id, from)
        if (did) source.show(id)
        return did
      }).forth()
      source.say(text)
    } else {
      steps.loud(text, () => {
        const was = at(id)
        putAt(id, to)
        return () => void putAt(id, was)
      })
    }
    return true
  }
  function leave(id: string): void {
    const line = now[at(id)]
    const from = started.get(id)
    if (!line || !isBlank(line) || Object.keys(marks[id] ?? {}).length > 0 || (from && (['quantity', 'unit', 'tax'] as const).some((key) => line[key] !== from[key]))) return
    source.slide()
    left.add(id)
    drop(id)
  }

  async function paste(rows: readonly string[][], id: string, field: LineField): Promise<{ id: string; field: LineField } | undefined> {
    const fields = source.fields()
    const here = steps.same()
    const seen = now
    const read = await readLines(rows, settings, { fields: fields.slice(fields.indexOf(field)), locale: locale.value, digits: source.digits(), title: source.title, amount: t('ui.lineAmount') })
    // A catalogue may take its time, and another paper lies here by now.
    if (!here()) return undefined
    const onto = at(id) >= 0
    // Behind the last line nothing stands that an empty row could pass over.
    const table = onto ? read : read.filter(({ blank }) => !blank)
    const count = table.filter(({ blank }) => !blank).length
    if (count === 0) return undefined
    // Made once: done again after an undo, the lines are the same ones.
    const ids = table.map((_, index) => (index === 0 && !onto ? next.value : lineId()))
    if (!onto) next.value = lineId()
    const doubts = table.reduce((sum, { wrong }) => sum + Object.keys(wrong).length, 0)
    const { head, left } = table.find((row) => row.head ?? row.left) ?? {}
    const said = [t('ui.linesPasted', { n: count }, count), doubts > 0 && t('ui.linesCheck', { n: doubts }, doubts), head && t('ui.linesHead', { text: short(head) }), left && t('ui.linesLeftOut', { text: short(left) })].filter(Boolean).join(', ')
    let first: { id: string; field: LineField } | undefined
    steps.loud(said, () => {
      const laid = layOver(now, at(id) >= 0 ? at(id) : now.length, table, ids, fresh, seen)
      const marked = Object.keys(laid.wrong).map((of) => [of, marks[of]] as const)
      first = undefined
      for (const [of, cells] of Object.entries(laid.wrong)) {
        const texts = Object.entries(cells) as [LineField, string][]
        marks[of] = Object.fromEntries(texts.map(([cell, text]) => [cell, t(cell === 'text' ? 'ui.lineNotListed' : 'ui.lineUnread', { text })]))
        if (texts[0]) first ??= { id: of, field: texts[0][0] }
      }
      set(laid.lines)
      return () => {
        for (const [of, cells] of marked) {
          if (cells) marks[of] = cells
          else delete marks[of]
        }
        set(liftOff(now, laid))
      }
    })
    return first
  }

  return {
    next, marks, put, pick: (id, option) => put(id, brought(option)), add, duplicate, remove, move, leave, paste, nameOf,
    close: () => void (writing = undefined),
    undo: steps.undo,
    redo: steps.redo,
  }
}
