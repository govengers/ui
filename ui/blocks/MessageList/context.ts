// What changes with every move of the pointer or the keys. Each row reads it for itself: passed down
// as props, one step of the pointer would draw the whole conversation again.
import type { ComputedRef, InjectionKey, Ref } from 'vue'

export interface MessageContext {
  isActive: (id: string) => boolean
  /** Its actions stand there because its Button was pressed. */
  isOpen: (id: string) => boolean
  toggle: (id: string) => void
  /** There is a finger that no row can feel coming: each has a Button for its actions. */
  touch: Readonly<Ref<boolean>>
  /** The message the Tab key comes to. */
  stop: ComputedRef<string | undefined>
  /** The message that is meant: `marked`. */
  marked: ComputedRef<string | undefined>
  /** It came in while the reader looked at the end. */
  fresh: Ref<string | undefined>
  /** Somebody was just led to it: it is tinted for a moment. */
  meant: Readonly<Ref<string | undefined>>
  narrow: Ref<boolean>
}

export const messageContext: InjectionKey<MessageContext> = Symbol('ui-messages')
