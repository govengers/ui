// What happens when a card is put down somewhere else: it stands there at once, the server is asked, it
// can be taken back where the application has a history (ui/undo.ts), and when the server says no it goes
// back and the reason is said on the screen.
import { nextTick, shallowReactive, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveConnection, LiveStatus, MutationTarget } from '@/api/runtime'
import { errorText, isTemporary } from '../../submit'
import { dismiss, toast } from '../../Toast/toast'
import { useUndo, type Undo } from '../../undo'
import type { Placement } from './board'

interface Options<Item extends { id: string }, Params extends object, Body> {
  connection: Readonly<Ref<LiveConnection>>
  status: Readonly<Ref<LiveStatus>>
  target: () => MutationTarget<Params, Body, Item>
  args: (item: Item, placement: Placement) => { parameters: Params; body: Body }
  /** Where a card stands now, as the list has it, and where an answer of the server says it stands: column and rank in one. */
  standsAt: (item: Item) => string | undefined
  placeIn: (item: Item) => string
  /** The item as it reads once it stands there. */
  placed: (item: Item, placement: Placement) => Item
  nameOf: (item: Item) => string
  columnName: (key: string) => string
  /** A place in words: "Doing, position 2 of 4". */
  where: (item: Item, placement: Placement) => string
  /** Why it was refused, in the words of the application. */
  reason: (failure: unknown, item: Item) => string | undefined
  again: (item: Item, placement: Placement) => void
  /** Called before the card moves, the answer after: the focus stays with it when the keys take a move back or do it again. */
  holdFocus: (item: Item) => () => void
  moved: (item: Item, placement: Placement) => void
  refused: (failure: unknown, item: Item) => void
}

/** The history of the application, where it has one. */
function historyHere(): Undo | undefined {
  try {
    return useUndo()
  } catch {
    return undefined
  }
}

export function useMoves<Item extends { id: string }, Params extends object, Body>(options: Options<Item, Params, Body>) {
  const { t } = useI18n()
  const history = historyHere()
  /** The last move of each card that has no answer yet. */
  const latest = new Map<string, object>()
  /** What was said of a card's refused move: it offers the old place again, until the card is moved once more. */
  const refusals = new Map<string, number>()
  /** Where one's own last move left a card, as the server said it; `on`: so many are on their way. */
  const left = shallowReactive(new Map<string, { at: string | undefined; on: number; nth: number }>())
  let sent = 0

  async function send(item: Item, placement: Placement): Promise<Item> {
    const focus = options.holdFocus(item)
    const { parameters, body } = options.args(item, placement)
    const nth = (sent += 1)
    const was = left.get(item.id)
    left.set(item.id, { at: was?.at, nth: was?.nth ?? 0, on: (was?.on ?? 0) + 1 })
    const call = options.connection.value.call(options.target(), parameters, body, { optimistic: options.placed(item, placement) })
    void nextTick(focus)
    let answer: Item | undefined
    try {
      return (answer = await call)
    } finally {
      const now = left.get(item.id)!
      // The answer to an earlier move may come last.
      const newer = answer !== undefined && nth > now.nth
      left.set(item.id, { at: newer ? options.placeIn(answer!) : now.at, nth: newer ? nth : now.nth, on: now.on - 1 })
    }
  }
  /** Somebody else moved it on since: to take one's own move back, or to do it again, would undo theirs. */
  function movedOn(item: Item): boolean {
    const mine = left.get(item.id)
    const now = options.standsAt(item)
    return mine?.at !== undefined && mine.on === 0 && now !== undefined && now !== mine.at
  }

  /** From one place to another. Rejects when the server refused it; the card is back by then. */
  async function move(item: Item, from: Placement, to: Placement): Promise<void> {
    const connection = options.connection.value
    // Nothing of a connection that ended or was replaced meanwhile (logout, another account) reaches
    // the page after the answer, the names of its cards included.
    const gone = (): boolean => options.connection.value !== connection || options.status.value === 'ended'
    const card = options.nameOf(item)
    const mine = {}
    latest.set(item.id, mine)
    if (refusals.has(item.id)) dismiss(refusals.get(item.id)!)
    refusals.delete(item.id)
    /** Asked again in the moment it is sent: the offer may stand on the screen a little longer than it holds. */
    const back = (placement: Placement): Promise<Item> => {
      // Like a refusal of the server: it is said, and not offered again.
      if (gone() || movedOn(item)) throw Object.assign(new Error(t('ui.movedSince')), { status: 409 })
      return send(item, placement)
    }
    let first = true
    const text = t('ui.moveDone', { card, where: from.column === to.column ? options.where(item, to) : options.columnName(to.column) })
    try {
      if (history) await history.change({
        text,
        do: () => {
          if (!first) return back(to)
          first = false
          return send(item, to)
        },
        undo: () => back(from),
        over: () => gone() || movedOn(item),
        onFailure: 'throw',
      })
      else await send(item, to)
    } catch (failure) {
      // Moved again meanwhile: the card is not where this one would have taken it, and nobody wants it there any more.
      if (!gone() && latest.get(item.id) === mine) {
        options.refused(failure, item)
        const reason = options.reason(failure, item) ?? errorText(failure, t)
        refusals.set(item.id, toast({ variant: 'danger', message: t('ui.moveRefused', { card, reason }), action: isTemporary(failure) ? { label: t('ui.retry'), run: () => options.again(item, to) } : undefined }))
      }
      throw failure
    } finally {
      if (latest.get(item.id) === mine) latest.delete(item.id)
    }
    if (!gone()) options.moved(item, to)
  }

  return { move }
}
