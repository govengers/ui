// New cards: what is written in the field of a column, what is on its way, and what was refused. Each stands in
// its column from the moment it is written until the server has answered, and each gets a place above the one
// before, also while none of them is there yet. No written word is lost but by the person's own hand, and
// none of it outlives the person: `stop` when the connection ends or belongs to somebody else.
import { computed, reactive, shallowReactive } from 'vue'
import { rankStep, type Placement } from './board'

/** Written, and not answered yet; with a `problem` it was refused, and waits for what the person says. */
export interface NewCard {
  id: number
  title: string
  problem?: string | undefined
  /** Trying it again as it is may help. */
  temporary?: boolean | undefined
  /** It is put right where it stands: the words now. */
  draft?: string | undefined
}
/** The field of a column: it keeps its words while it is closed. */
export interface Writing {
  open: boolean
  title: string
  /** Why these words were refused, or that there are none. */
  problem: string | undefined
}
interface Options {
  create: (title: string, placement: Placement) => Promise<unknown>
  /** The place above all cards of a column. */
  top: (column: string) => Placement
  /** Why it was refused, in words. */
  reason: (failure: unknown) => string
  temporary: (failure: unknown) => boolean
  /** What stands at the field when there is nothing in it. */
  missing: () => string
  /** It could not go back into the field: there are other words in it, or it is closed. */
  refused: (title: string, reason: string) => void
}

/** After an answer, the card from the server may still take as long as this to come in, in ms. */
const settles = 200

export function useNewCards({ create, top, reason, temporary, missing, refused }: Options) {
  const coming = shallowReactive(new Map<string, readonly NewCard[]>())
  const fields = shallowReactive(new Map<string, Writing>())
  /** The rank given last, per column. */
  const given = new Map<string, number>()
  const answered = new Map<string, number>()
  let made = 0
  /** A new one with every person: an answer to somebody before is not for this one. */
  let person = {}

  const inColumn = (column: string): readonly NewCard[] => coming.get(column) ?? []
  const leave = (column: string, card: NewCard): void => void coming.set(column, inColumn(column).filter((other) => other !== card))
  const alter = (column: string, card: NewCard, now: Partial<NewCard>): void => void coming.set(column, inColumn(column).map((other) => (other === card ? { ...card, ...now } : other)))

  function open(column: string): void {
    const field = fields.get(column)
    if (field) field.open = true
    else fields.set(column, reactive({ open: true, title: '', problem: undefined }))
  }
  function close(column: string): void {
    const field = fields.get(column)
    if (field?.title.trim()) field.open = false
    else fields.delete(column)
  }

  /** What is in the field, now a card. The next one can be written while this one is on its way. */
  async function add(column: string): Promise<void> {
    const field = fields.get(column)
    if (!field) return
    const title = field.title.trim()
    field.problem = title === '' ? missing() : undefined
    if (title === '') return
    field.title = ''
    await make(column, title)
  }

  async function make(column: string, title: string): Promise<void> {
    const mine = person
    const place = top(column)
    // Never the same twice: between two equal ranks nothing can be put.
    const rank = Math.min(place.rank, (given.get(column) ?? Infinity) - rankStep)
    given.set(column, rank)
    const card: NewCard = { id: (made += 1), title }
    coming.set(column, [card, ...inColumn(column)])
    try {
      await create(title, { ...place, rank })
      if (mine !== person) return
      answered.set(column, performance.now())
      leave(column, card)
    } catch (failure) {
      if (mine !== person) return
      const problem = reason(failure)
      const field = fields.get(column)
      if (field?.open && field.title === '') {
        Object.assign(field, { title, problem })
        return leave(column, card)
      }
      alter(column, card, { problem, temporary: temporary(failure) })
      refused(title, problem)
    }
  }

  return {
    in: inColumn,
    field: (column: string): Writing | undefined => fields.get(column),
    open, close, add,
    again(column: string, card: NewCard): Promise<void> {
      leave(column, card)
      return make(column, card.title)
    },
    /** In its place, so that what is being written in the field above stays there. */
    edit: (column: string, card: NewCard, draft = card.title): void => alter(column, card, { draft }),
    /** What was changed stays with it. */
    endEdit: (column: string, card: NewCard): void => alter(column, card, { draft: undefined, title: card.draft?.trim() || card.title }),
    async send(column: string, card: NewCard): Promise<void> {
      const title = card.draft?.trim() ?? ''
      if (title === '') return alter(column, card, { problem: missing() })
      leave(column, card)
      await make(column, title)
    },
    discard: leave,
    /** Somebody is writing, or something written is not a card yet: the columns are needed for it. */
    busy: computed(() => [...fields.values()].some((field) => field.open) || [...coming.values()].some((cards) => cards.length > 0)),
    /** A card that comes into this column now takes the place of one that stood there already. */
    awaited: (column: string): boolean => inColumn(column).length > 0 || performance.now() - (answered.get(column) ?? -Infinity) < settles,
    stop(): void {
      person = {}
      for (const kept of [coming, fields, given, answered]) kept.clear()
    },
  }
}
export type NewCards = ReturnType<typeof useNewCards>
