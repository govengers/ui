// useLineErrors: what is wrong, by line and field. A server names a field by the place of its line
// (`lines.2.price`), but the page stays open: a line keeps its error when others go or move, and
// loses it with the next key in that field.
import { computed, ref, watch, type ComputedRef } from 'vue'
import type { Line, LineErrors, LineField } from './lines'

export function useLineErrors(source: { errors: () => Readonly<Record<string, string>> | undefined; name: () => string; lines: () => readonly Line[]; /** What a paste left behind. */ marks: Readonly<Record<string, LineErrors>>; /** They came: the first line that has one. */ first: (id: string, refused: (id: string) => boolean) => void }): { errorsOf: ComputedRef<Record<string, LineErrors>>; forget: (id: string, fields: readonly string[]) => void } {
  const refused = ref<Record<string, LineErrors>>({})
  watch(() => ({ ...source.errors() }), (errors) => {
    const found: Record<string, LineErrors> = {}
    for (const [name, text] of Object.entries(errors)) {
      if (!name.startsWith(`${source.name()}.`)) continue
      const [index = '', field = ''] = name.slice(source.name().length + 1).split('.')
      const line = source.lines()[Number(index)]
      if (line) (found[line.id] ??= {})[field as LineField] = text
    }
    refused.value = found
    const first = source.lines().find(({ id }) => found[id])
    if (first) source.first(first.id, (id) => id in found)
  }, { immediate: true })

  return {
    errorsOf: computed(() => Object.fromEntries([...new Set([...Object.keys(refused.value), ...Object.keys(source.marks)])].map((id) => [id, { ...refused.value[id], ...source.marks[id] }]))),
    forget(id, fields) {
      const wrong = refused.value[id]
      if (wrong) for (const field of fields) delete wrong[field as LineField]
    },
  }
}
