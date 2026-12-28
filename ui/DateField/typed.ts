// A field somebody types into in their own way, and whose value is written one way: the text while
// they type, what was read from it, and the reason when it cannot be taken. DateField and TimeField
// are this with a parser each around an Input.
import { computed, nextTick, onScopeDispose, provide, ref, useAttrs, watch, type ShallowRef } from 'vue'
import { fieldId, fieldKey, useField, useRefusal, useReset } from '../Field/field'
import type Input from '../Input/Input.vue'

export interface Typed {
  value: () => string | null
  /** What a text means; undefined for nothing. */
  parse: (text: string) => string | undefined
  /** How the field writes a value. */
  write: (value: string) => string
  /** Why the value read from a text cannot be taken; undefined when it can. */
  refuse: (value: string | undefined, text: string) => string | undefined
  take: (value: string | null) => void
  control: Readonly<ShallowRef<InstanceType<typeof Input> | null>>
}

export function useTyped({ value, parse, write, refuse, take, control }: Typed) {
  /** What stands in the field while it differs from the value; null while it does not. */
  const typed = ref<string | null>(null)
  /** Somebody left the field with something in it that cannot be taken. */
  const left = ref(false)

  const text = computed(() => typed.value ?? (value() === null ? '' : write(value()!)))
  const read = computed(() => (typed.value === null ? value() ?? undefined : typed.value.trim() === '' ? undefined : parse(typed.value)))
  const wrong = computed(() => (text.value.trim() === '' ? undefined : refuse(read.value, text.value.trim())))
  /** What leaving the field now would take. */
  const understood = computed(() => (typed.value !== null && wrong.value === undefined ? read.value : undefined))
  /** The same, to be seen beside an unfinished text: "next fri" is the 1st of January. */
  const reading = computed(() => (understood.value !== undefined && write(understood.value) !== typed.value?.trim() ? understood.value : undefined))

  /** The same for those who do not see it, when the typing pauses: every letter would be another date. */
  const heard = ref<string>()
  let pause: ReturnType<typeof setTimeout> | undefined
  watch(reading, (now) => {
    clearTimeout(pause)
    heard.value = undefined
    if (now !== undefined) pause = setTimeout(() => (heard.value = now), 500)
  })
  onScopeDispose(() => clearTimeout(pause))

  const field = useField()
  const element = (): HTMLInputElement | null | undefined => control.value?.input

  // The browser's own check knows it too: the form is not sent, and useSubmit says the sentence at the field.
  useRefusal(element, () => wrong.value)
  // The same value, and wrong since another field moved its limit: nobody is going to leave this one, so it is
  // said now. What became right, by that or by a day pressed in the calendar, is taken back; a text that was
  // refused and stands there as if it were the value becomes it.
  watch([value, wrong] as const, ([now, reason], [then]) => {
    const input = element()
    if (reason === undefined && left.value && typed.value !== null && input !== document.activeElement) return commit()
    if (!input || (!input.validity.valid && (now !== then || typed.value !== null))) return
    left.value = reason !== undefined
    field?.judge(input)
  }, { flush: 'post' })

  /** What the field wrote is replaced as a whole by the next key; what somebody types is theirs. */
  function select(): void {
    void nextTick(() => {
      const input = element()
      if (typed.value === null && input && input === document.activeElement) input.select()
    })
  }

  // Set from outside (a day pressed in the calendar, another record): what was typed is over.
  watch(value, (now) => {
    if (now !== answer) came = answer = now // Another record, or another field computed it.
    if (now === null && wrong.value !== undefined) return // Our own answer to a text that cannot be taken.
    typed.value = null
    left.value = false
    select()
  }, { flush: 'sync' })

  /** What stood there when somebody came, and what this field said last. */
  let came = value()
  let answer = value()
  function give(next: string | null): void {
    answer = next
    if (next !== value()) take(next)
  }

  // The changes of the form were discarded: a text that never became a value goes, too.
  useReset(() => element()?.form, () => {
    typed.value = null
    left.value = false
  })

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
    give(taken)
    select()
  }
  function put(next: string | null): void {
    typed.value = null
    left.value = false
    give(next)
    select()
  }
  /** A value by an arrow key. Out of "99.99." none makes a date: it stays, and says what is wrong with it. */
  function step(next: () => string | undefined): void {
    if (read.value === undefined && text.value.trim() !== '') return commit()
    const to = next()
    if (to !== undefined) put(to)
  }
  /** Meant, not tried: Enter, and a day pressed in the calendar. Escape does not take it back. */
  function enter(): void {
    commit()
    if (!left.value) came = answer
  }
  function choose(next: string): void {
    put(next)
    came = next
  }

  const on = {
    focus(): void {
      if (typed.value === null) came = value()
      select()
    },
    // The first press means the whole field, the second one sets the cursor. Safari gives the selection up
    // after the click when the browser moves the focus itself.
    mousedown(event: MouseEvent): void {
      const input = element()
      if (event.button !== 0 || event.target !== input || document.activeElement === input || input?.disabled) return
      event.preventDefault()
      input?.focus()
    },
    /** Escape takes back what was typed or stepped to; the next one closes the panel or the dialog around the field. */
    escape(event: KeyboardEvent): void {
      if (event.isComposing || (typed.value === null && value() === came)) return
      event.preventDefault()
      event.stopPropagation()
      put(came)
      // Also where the page keeps its value: the next Escape is not ours.
      void nextTick(() => (came = value()))
    },
  }

  // A Field around it says the sentence, as it does for every control. Alone it stands under the
  // control, and the Input in here hears of it as if there were a Field.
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
    judge: () => undefined,
  })
  return { id, text, read, reading, heard, understood, problem, type, commit, step, enter, choose, on }
}
