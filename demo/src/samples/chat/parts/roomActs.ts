// What one does with a channel, from the list beside every view as from the overview of all channels: come
// in, go out, how loud it is, where it stands in one's own list. The menu is the same in both places.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useConfirm } from '../../../../../ui/Dialog/confirm'
import type { MenuEntry, MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { toast } from '../../../../../ui/Toast/toast'
import { useAct } from '../act'
import { archiveChannel, followChannel, joinChannel, leaveChannel, moveChannel } from '../commands/channels'
import { muteChannel, rulesOf } from '../commands/settings'
import { beforeAt, sectionsOf, spotOf, spotsFor, type Spot } from '../derive/list'
import { isChannel } from '../derive/places'
import { addressOf } from '../places'
import { state } from '../state'
import type { Channel, Id } from '../types'
import { useWords } from '../words'

export function useRoomActs() {
  const { t } = useI18n()
  const router = useRouter()
  const words = useWords()
  const confirm = useConfirm()
  const { act, ask } = useAct()

  /** Puts it into your list and opens it. */
  async function join(id: Id): Promise<void> {
    if (await act(t('chat.channels.wasJoined', { name: words.where(id) }), () => joinChannel({ id }))) await router.push(addressOf({ conversation: id }))
  }
  /** Out of an open one one can come back; into a private one somebody has to invite you. */
  async function leave({ id, name, private: closed }: Channel): Promise<void> {
    if (!closed) return void act(t('chat.channels.wasLeft', { name: words.where(id) }), () => leaveChannel({ id }))
    const left = t('chat.channels.wasLeft', { name: words.where(id) })
    // Nobody can take it back, so it is only said.
    if (await confirm({ title: t('chat.channels.leaveTitle', { name }), text: t('chat.channels.leaveText'), action: t('chat.channels.leaveAction'), danger: true, call: 'leaveChannel', run: () => ask(() => leaveChannel({ id })) })) toast({ message: left })
  }
  const mute = (id: Id, muted: boolean): void => void act(t(muted ? 'chat.channels.wasMuted' : 'chat.channels.wasUnmuted', { name: words.where(id) }), () => muteChannel({ id, muted }))
  const follow = (id: Id, on: boolean): void => void act(t(on ? 'chat.channels.wasFollowed' : 'chat.channels.wasUnfollowed', { name: words.where(id) }), () => followChannel({ id, follow: on }))
  const archive = (id: Id, archived: boolean): void => void act(t(archived ? 'chat.channels.wasArchived' : 'chat.channels.wasReopened', { name: words.where(id) }), () => archiveChannel({ id, archived }))
  const move = (id: Id, spot: Spot): Promise<boolean> => act(t('chat.channels.wasMoved', { name: words.where(id), place: whereOf(id, spot) }), () => moveChannel({ id, section: spot.section, before: beforeAt(state, id, spot) }))
  /** To the end of a heading, which may be new. */
  const moveUnder = (id: Id, section: string): Promise<boolean> => move(id, { section, at: sectionsOf(state).find((each) => each.section === section)?.ids.filter((other) => other !== id).length ?? 0 })
  const whereOf = (id: Id, { section, at }: Spot): string => t('chat.channels.place', { section: words.heading(section), n: at + 1, total: Math.max(1, spotsFor(state, id).filter((spot) => spot.section === section).length) })

  /** The channel that gets a heading of its own: parts/NewSection.vue asks for its name. */
  const heading = ref<Id>()
  const headed = computed({ get: () => heading.value !== undefined, set: (open) => { if (!open) heading.value = undefined } })

  function menuOf(id: Id): MenuEntry[] {
    const channel = state.conversations[id]
    if (!isChannel(channel)) return []
    const seat = state.seats[id]
    const own = channel.createdBy === state.me
    if (channel.archivedAt !== undefined) return own ? [{ label: t('chat.channels.reopen'), icon: 'archive', action: 'archiveChannel', run: () => archive(id, false) }] : []
    if (seat === undefined) return []
    const level = rulesOf().levels[id]
    const spots = spotsFor(state, id)
    const here = spotOf(state, id)!
    const at = spots.findIndex(({ section, at: nth }) => section === here.section && nth === here.at)
    const step = (label: string, icon: 'arrow-up' | 'arrow-down', spot: Spot | undefined): MenuItem => ({ label, icon, action: 'moveChannel', disabled: spot === undefined, run: () => { if (spot) void move(id, spot) } })
    return [
      { label: t('chat.channels.mute'), icon: 'bell-off', action: 'muteChannel', checked: level === 'none', run: () => mute(id, level !== 'none') },
      { label: t('chat.channels.follow'), icon: 'inbox', action: 'followChannel', checked: seat.followed, run: () => follow(id, !seat.followed) },
      { label: '-' },
      step(t('chat.channels.up'), 'arrow-up', spots[at - 1]),
      step(t('chat.channels.down'), 'arrow-down', spots[at + 1]),
      {
        label: t('chat.channels.section'), icon: 'list', detail: words.heading(seat.section), items: [
          { single: true, items: sectionsOf(state).map(({ section }) => ({ label: words.heading(section), action: 'moveChannel', checked: section === seat.section, run: () => { if (section !== seat.section) void moveUnder(id, section) } })) },
          { label: t('chat.channels.newSection'), icon: 'plus', run: () => { heading.value = id } },
        ],
      },
      { label: '-' },
      ...(own ? [{ label: t('chat.channels.archive'), icon: 'archive' as const, action: 'archiveChannel', run: () => archive(id, true) }] : []),
      { label: t('chat.channels.leave'), icon: 'log-out', action: 'leaveChannel', run: () => void leave(channel) },
    ]
  }
  return { join, leave, follow, archive, move, moveUnder, whereOf, menuOf, heading, headed }
}
