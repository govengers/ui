// What can be done with a link: copy it, give it more time, share the newer version, end it. And its
// address, which is the one thing that leaves the house.
import { useI18n } from 'vue-i18n'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { clean } from '../../address'
import { toast } from '../../../../../ui/Toast/toast'
import type { Day, Id } from '../model/types'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type ShownShare } from '../world'

export interface ShareActs {
  /** In full, as somebody outside types it: without the look and the states somebody here has chosen. */
  addressOf(token: string): string
  /** The same page for us, which is not counted; `document` is the one that lies open. */
  previewOf(share: ShownShare, document?: Id): RouteLocationRaw
  copy(share: ShownShare): Promise<void>
  /** Throws when it is refused: the dialog says why. */
  extend(share: ShownShare, ends: Day): Promise<boolean>
  shareCurrent(share: ShownShare): Promise<boolean>
  end(share: ShownShare): Promise<boolean>
}

export function useShareActs(): ShareActs {
  const { t } = useI18n()
  const router = useRouter()
  const words = useWords()
  const { run } = useCommand()
  const addressOf = (token: string): string => new URL(clean(router.resolve({ name: 'share', params: { token } }).href), location.href).href
  return {
    addressOf,
    previewOf: ({ token }, document) => ({ name: 'share', params: { token }, query: { preview: 'yes', ...(document === undefined ? {} : { document }) } }),
    async copy({ token }) {
      const done = await navigator.clipboard?.writeText(addressOf(token)).then(() => true, () => false) ?? false
      toast({ message: t(`documents.sharing.done.${done ? 'copied' : 'copyFailed'}`), variant: done ? 'neutral' : 'warning' })
    },
    extend: ({ id, forWhom }, ends) => run({ text: t('documents.sharing.done.extended', { who: forWhom, day: words.value.day(ends) }), call: calls.extendShareLink, params: { id }, body: { ends }, onFailure: 'throw' }),
    shareCurrent: ({ id, forWhom }) => run({ text: t('documents.sharing.done.current', { who: forWhom }), call: calls.shareCurrentVersion, params: { id }, body: undefined }),
    end: ({ id, forWhom }) => run({ text: t('documents.sharing.done.ended', { who: forWhom }), call: calls.revokeShareLink, params: { id }, body: undefined }),
  }
}
