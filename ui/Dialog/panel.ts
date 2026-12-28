// What Dialog and Sheet have in common beside ui/modal.ts: their props, and the question that comes
// before typed text is lost.
import { computed, nextTick, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useModal } from '../modal'
import type { Submission } from '../submit'

/** What the parts of the panel show. */
export interface FrameProps {
  /** The heading and the accessible name. */
  title: string
  /** A line under the title. */
  description?: string | undefined
  /** `form` of `useSubmit`: body and actions stand in one <form>, Enter in a field sends it, and what was typed is not lost without a question. */
  form?: Submission['form'] | undefined
  /** The call behind it runs: nothing closes it until the answer is there. */
  busy?: boolean | undefined
  /** Why the call failed, above the actions. */
  error?: string | undefined
  /** No X; Escape and a press beside it do nothing. The actions are the only way out. */
  persistent?: boolean | undefined
}

export interface PanelProps extends FrameProps {
  /** Something would be lost: closing asks first. With `form` it finds out by itself. */
  dirty?: boolean | undefined
  /** Open in the page flow, no modal: docs and previews only. */
  inline?: boolean | undefined
}

export interface Panel {
  /** For the <dialog>. */
  bind: ComputedRef<Record<string, unknown>>
  /** For the DialogFrame. */
  frame: ComputedRef<FrameProps & { typed: Typed; preview: boolean }>
  /** The person closes it: asks when something would be lost. */
  close: () => void
  /** The question stands in place of the actions. */
  asking: Ref<boolean>
  discard: () => void
}
/** All that is chosen in a list of several; its `value` is only the first. */
const chosen = (list: HTMLSelectElement): string => [...list.selectedOptions].map(({ value }) => value).join('\n')

/** Listeners for the <form>. */
export type Typed = Record<string, (event: Event) => void>

export function usePanel(element: Readonly<Ref<HTMLDialogElement | null>>, open: Ref<boolean>, props: Readonly<PanelProps>, closed: () => void): Panel {
  const asking = ref(false)
  const typed = useTyped()
  const { bind, close } = useModal(element, open, {
    busy: () => props.busy,
    persistent: () => props.persistent,
    inline: () => props.inline,
    mayClose: () => {
      asking.value ||= props.dirty ?? (props.form !== undefined && typed.lost())
      return !asking.value
    },
    closed,
  })
  watch(open, (now) => {
    if (!now) return
    asking.value = false
    typed.forget()
  })
  // The question stays in place while the panel leaves, or the actions would be back for a moment.
  const discard = (): void => void (open.value = false)
  const frame = computed(() => ({ title: props.title, description: props.description, form: props.form, busy: props.busy, error: props.error, persistent: props.persistent, typed: typed.on, preview: props.inline === true }))
  return { bind, frame, close, asking, discard }
}

/**
 * Whether the fields of a form hold something else than before the person touched them. What the page
 * puts in (a record that arrives late) is no change of theirs, and typing a word and taking it out
 * again is none either. Where a further step brings fields of its own, only what was typed counts.
 */
function useTyped() {
  let form: HTMLFormElement | undefined
  let before = new Map<string, string>()
  let touched = false
  /** In a step that is not on the screen any more. */
  let earlier = false

  function held(): Map<string, string> {
    const now = new Map<string, string>()
    for (const field of form?.elements ?? []) {
      const { name, type, value, checked } = field as HTMLInputElement
      if (!name || type === 'submit' || type === 'button' || field.closest('dialog') !== form!.closest('dialog')) continue
      // Two of the same name are two fields: the rows of a list, the choices of a group.
      let key = name
      while (now.has(key)) key += ' '
      now.set(key, type === 'checkbox' || type === 'radio' ? `${value} ${checked}` : type === 'select-multiple' ? chosen(field as HTMLSelectElement) : value)
    }
    return now
  }
  const differs = (now: Map<string, string>): boolean => now.size !== before.size || [...now].some(([key, value]) => before.get(key) !== value)

  /** An act begins: until the first change, this is how it was. */
  function begin(event: Event): void {
    form = event.currentTarget as HTMLFormElement
    if (!touched) before = held()
  }
  /** It ends. A switch or a list of choices writes its field with the next render, and so does an arrow key in a date, without any `input`. */
  async function end(): Promise<void> {
    await nextTick()
    const now = held()
    if (before.size > 0 && now.size > 0 && ![...before.keys()].some((key) => now.has(key))) {
      earlier ||= touched
      touched = false
      before = now
    } else touched ||= differs(now)
  }
  return {
    // Speech input and a screen reader press without a pointer: they focus, or send a mouse.
    on: { onFocusinCapture: begin, onPointerdownCapture: begin, onMousedownCapture: begin, onKeydownCapture: begin, onBeforeinputCapture: begin, onInput: end, onChange: end, onClick: end, onKeyup: end },
    lost: () => earlier || (touched && differs(held())),
    forget: () => {
      touched = earlier = false
      form = undefined
    },
  }
}
