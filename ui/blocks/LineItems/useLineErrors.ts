// useLineErrors: what is wrong, by line and field. A server names a field by the place of its line
// (`lines.2.price`), but the page stays open: a line keeps its error when others go or move, and
// loses it with the next key in that field.
import { computed, ref, watch, type ComputedRef } from 'vue'
import type { Line, LineErrors, LineField } from './lines'

interface Source {
  errors: () => Readonly<Record<string, string>> | undefined
  name: () => string
  lines: () => readonly Line[]
  /** What a paste left behind. */
  marks: Readonly<Record<string, LineErrors>>
  /** New ones came: the first line that has one. */
  first: (id: string, refused: (id: string) => boolean) => void
}

export function useLineErrors(source: Source): { errorsOf: ComputedRef<Record<string, LineErrors>>; forget: (id: string, fields: readonly string[]) => void } {
  const refused = ref<Record<string, LineErrors>>({})
  /** Where a name was when its error came: by now another line may stand in that place. */
  const placed = new Map<string, { id: string; field: LineField }>()

  watch(() => ({ of: source.errors(), all: { ...source.errors() } }), ({ of, all }, was) => {
    // The same object with less or more in it, as useSubmit keeps it; another one is another answer.
    const known = was && was.of === of ? was.all : {}
    if (was?.of !== of) refused.value = {}
    for (const name of Object.keys(known)) {
      const at = placed.get(name)
      if (!(name in all) && at) delete refused.value[at.id]?.[at.field]
    }
    for (const [name, text] of Object.entries(all)) {
      if (known[name] === text || !name.startsWith(`${source.name()}.`)) continue
      const [index = '', field = ''] = name.slice(source.name().length + 1).split('.')
      const id = source.lines()[Number(index)]?.id
      if (id === undefined) continue
      placed.set(name, { id, field: field as LineField })
      ;(refused.value[id] ??= {})[field as LineField] = text
    }
    // One that goes because somebody types there opens nothing under the hands.
    if (Object.keys(all).every((name) => was && name in was.all)) return
    const has = (id: string): boolean => Object.keys(refused.value[id] ?? {}).length > 0
    const first = source.lines().find(({ id }) => has(id))
    if (first) source.first(first.id, has)
  }, { immediate: true })

  return {
    errorsOf: computed(() => Object.fromEntries([...new Set([...Object.keys(refused.value), ...Object.keys(source.marks)])].map((id) => [id, { ...refused.value[id], ...source.marks[id] }]))),
    forget(id, fields) {
      const wrong = refused.value[id]
      if (wrong) for (const field of fields) delete wrong[field as LineField]
    },
  }
}
