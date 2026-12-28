// A field somebody types into in their own way, and whose value is written one way: the text while
// they type, what was read from it, and the reason when it cannot be taken. DateField and TimeField
// are this with a parser each around an Input.
import { computed, onMounted, provide, ref, useAttrs, watch, type ShallowRef } from 'vue'
import { fieldId, fieldKey, useField } from '../Field/field'
import type Input from '../Input/Input.vue'

export interface Typed {
  value: () => string | null
  /** What a text means; undefined for nothing. */
  parse: (text: string) => string | undefined
  /** How the field writes a value. */
  write: (value: string) => string
  /** Why a text, or the value read from it, cannot be taken; undefined when it can. */
  refuse: (value: string | undefined) => string | undefined
  take: (value: string | null) => void
  control: Readonly<ShallowRef<InstanceType<typeof Input> | null>>
}

export function useTyped({ value, parse, write, refuse, take, control }: Typed) {
  /** What stands in the field while it differs from the value; null while it does not. */
  const typed = ref<string | null>(null)
  /** Somebody left the field with something in it that cannot be taken. */
  const left = ref(false)

  const text = computed(() => typed.value ?? (value() === null ? '' : write(value()!)))
  const read = computed(() => (typed.value?.trim() ? parse(typed.value) : value() ?? undefined))
  const wrong = computed(() => (text.value.trim() === '' ? undefined : refuse(read.value)))
  /** What the field took from an unfinished text, to be seen beside it: "next fri" is the 1st of January. */
  const reading = computed(() => (typed.value !== null && read.value !== undefined && wrong.value === undefined && write(read.value) !== typed.value.trim() ? read.value : undefined))

  // The browser's own check knows it too: the form is not sent, and useSubmit says the sentence at the field.
  const tell = (): void => (control.value?.$el as HTMLElement | undefined)?.querySelector('input')?.setCustomValidity(wrong.value ?? '')
  onMounted(tell)
  watch(wrong, tell, { flush: 'sync' })

  // Set from outside (a day pressed in the calendar, another record): what was typed is over.
  watch(value, (now) => {
    if (now === null && wrong.value !== undefined) return // Our own answer to a text that cannot be taken.
    typed.value = null
    left.value = false
  }, { flush: 'sync' })

  function type(next: string | number | null): void {
    typed.value = String(next ?? '')
    if (wrong.value === undefined) left.value = false
  }
  /** Takes the text as it stands: on leaving, and with Enter before the form is sent. */
  function commit(): void {
    if (typed.value === null) return
    const taken = typed.value.trim() === '' || wrong.value !== undefined ? null : read.value ?? null
    left.value = wrong.value !== undefined
    if (left.value) typed.value = typed.value.trim()
    else typed.value = null
    if (taken !== value()) take(taken)
  }
  /** A value by an arrow key. */
  function put(next: string): void {
    typed.value = null
    left.value = false
    if (next !== value()) take(next)
  }

  // A Field around it says the sentence, as it does for every control. Alone it stands under the
  // control, and the Input in here hears of it as if there were a Field.
  const field = useField()
  const attrs = useAttrs()
  const id = field?.id ?? (attrs['id'] as string | undefined) ?? fieldId()
  const problem = computed(() => (left.value && !field ? wrong.value : undefined))
  if (!field) provide(fieldKey, {
    id,
    label: computed(() => (attrs['aria-label'] as string | undefined) ?? ''),
    group: ref(false),
    describedBy: computed(() => (problem.value ? `${id}-problem` : undefined)),
    invalid: computed(() => problem.value !== undefined),
    required: ref(undefined),
    room: ref(),
    note: ref(''),
  })
  return { id, text, read, reading, problem, type, commit, put }
}
