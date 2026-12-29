// The keys of the message one is on: the arrows walk the messages (MessageList), a letter does something
// with the one that has the focus. Outside the list the same letters belong to the page.
import { nextTick, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { state } from '../state'
import type { Message } from '../types'

export interface Letters {
  /** The element of the list: only there. */
  scope: MaybeRefOrGetter<HTMLElement | null>
  /** The one the keys are on. */
  message: () => Message | undefined
  inThread: () => boolean
  /** The actions above the message, whose panels open where they hang. */
  actions: () => { react(): void; later(): void; openThread(): void } | undefined
  edit: (message: Message) => void
  unread: (message: Message) => void
  /** From a thread back to its first message in the channel. */
  out: () => void
  /** The conversation beside it has the same letters: the overview shows them once. */
  again?: boolean
}

export function useLetters({ scope, message, inThread, actions, edit, unread, out, again = false }: Letters): void {
  const { t } = useI18n()
  /** The first key on a message brings its actions. */
  const withActions = (run: (there: NonNullable<ReturnType<Letters['actions']>>) => void): void => void nextTick(() => { const there = actions(); if (there) run(there) })
  useShortcuts(() => t('chat.keys.messages'), () => {
    const at = message()
    const there = at !== undefined && at.deletedAt === undefined
    return [
      { keys: 'r', label: t('chat.keys.react'), run: () => withActions((there) => there.react()), when: there },
      { keys: 'e', label: t('chat.keys.edit'), run: () => edit(at!), when: there && at.from === state.me && at.decision === undefined },
      { keys: 'l', label: t('chat.keys.later'), run: () => withActions((there) => there.later()), when: there },
      { keys: 'u', label: t('chat.item.unreadFrom'), run: () => unread(at!), when: there },
    ]
  }, { scope, listed: !again })
  useShortcuts(() => t('chat.keys.messages'), () => [inThread()
    ? { keys: 'arrowleft', label: t('chat.keys.out'), run: out }
    : { keys: ['t', 'arrowright'], label: t('chat.keys.thread'), run: () => withActions((there) => there.openThread()), when: message() !== undefined }], { scope })
}
