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
  frame: ComputedRef<FrameProps & { typed: Typed }>
  /** The person closes it: asks when something would be lost. */
  close: () => void
  /** The question stands in place of the actions. */
  asking: Ref<boolean>
  discard: () => void
}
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
  const frame = computed(() => ({ title: props.title, description: props.description, form: props.form, busy: props.busy, error: props.error, persistent: props.persistent, typed: typed.on }))
  return { bind, frame, close, asking, discard }
}

/**
 * Whether the fields of a form hold something else than before the person touched them. What the page
 * puts in (a record that arrives late) is no change of theirs, and typing a word and taking it out
 * again is none either.
 */
function useTyped() {
  let before = ''
  let form: HTMLFormElement | undefined
  let touched = false
  const held = (): string => [...(form?.elements ?? [])].map((field) => {
    const { name, type, value, checked } = field as HTMLInputElement
    return name && type !== 'submit' && type !== 'button' ? `${name}=${type === 'checkbox' || type === 'radio' ? `${value}${checked}` : value}` : ''
  }).join('\n')

  /** An act begins: until the first change, this is how it was. */
  function begin(event: Event): void {
    form = event.currentTarget as HTMLFormElement
    if (!touched) before = held()
  }
  /** It ends. A switch or a list of choices writes its field with the next render. */
  async function end(): Promise<void> {
    await nextTick()
    touched ||= held() !== before
  }
  return {
    on: { onPointerdownCapture: begin, onKeydownCapture: begin, onBeforeinputCapture: begin, onInput: end, onChange: end, onClick: end },
    lost: () => touched && held() !== before,
    forget: () => {
      touched = false
      form = undefined
    },
  }
}
