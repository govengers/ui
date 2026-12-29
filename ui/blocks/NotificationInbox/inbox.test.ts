import { describe, expect, test } from 'bun:test'
import { effectScope, ref, shallowRef } from 'vue'
import { sectionsOf, short, whenOf, type InboxEntry, type NotificationLike } from './inbox'
import { useHeld, useMarks } from './useInbox'

const row = (id: string, createdAt = '2026-11-02T10:00:00', readAt: string | null = null): NotificationLike => ({ id, title: id, createdAt, readAt })
const rows = [row('a'), row('b', '2026-11-02T09:00:00', '2026-11-02T09:30:00'), row('c', '2026-11-01T08:00:00')]
const words = { locale: 'en', at: new Date('2026-11-02T10:30:00'), t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${Object.values(values).join(' ')}` : key) }
const entry = (item: NotificationLike): InboxEntry => ({ item, unread: item.readAt === null })

function deferred() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

describe('sectionsOf', () => {
  test('what waits stands first and only there, the others by day', () => {
    const sections = sectionsOf([...rows, row('d', '2026-10-28T08:00:00'), row('e', '2025-12-30T08:00:00')].map(entry), ({ id }) => id === 'c', words)
    expect(sections.map(({ label, entries }) => [label, ...entries.map(({ item }) => item.id)])).toEqual([
      ['ui.inboxNeeds', 'c'], ['ui.today', 'a', 'b'], ['Wednesday, October 28', 'd'], ['Tuesday, December 30, 2025', 'e'],
    ])
  })
  test('of two that wait the one due sooner stands above, and those without a day keep their place', () => {
    const due: Record<string, string> = { b: '2026-11-08', c: '2026-11-04' }
    const [waiting] = sectionsOf([row('z'), ...rows, row('y')].map((item) => ({ ...entry(item), signs: { due: due[item.id] } })), () => true, words)
    expect(waiting!.entries.map(({ item }) => item.id)).toEqual(['z', 'a', 'c', 'b', 'y'])
  })
  test('nothing waits: no empty heading', () => {
    expect(sectionsOf(rows.map(entry), () => false, words).map(({ key }) => key)).toEqual(['2026-11-02', '2026-11-01'])
  })
})

describe('whenOf', () => {
  const when = (createdAt: string, waits = false, due?: string) => whenOf({ item: row('x', createdAt), unread: true, signs: { due } }, waits, words)
  test('minutes for the last hour, then the time of its day', () => {
    expect(when('2026-11-02T10:29:40').text).toBe('now')
    expect(when('2026-11-02T10:16:00').text).toBe('14 min. ago')
    expect(when('2026-11-02T09:29:00').text).toMatch(/^9:29/)
    expect(when('2026-11-01T09:29:00').text).toMatch(/^9:29/)
  })
  test('a clock that runs ahead of this one is no future', () => {
    expect(when('2026-11-02T10:33:00').text).toBe('now')
  })
  test('one that waits names its day, or until when', () => {
    expect(when('2026-11-01T09:29:00', true).text).toBe('yesterday')
    expect(when('2026-11-01T09:29:00', true, '2026-11-03')).toMatchObject({ text: 'ui.due tomorrow', late: false })
    expect(when('2026-11-01T09:29:00', true, '2026-11-01')).toMatchObject({ text: 'ui.due yesterday', late: true })
    // Only for those that wait: a day that is over says nothing about news.
    expect(when('2026-11-01T09:29:00', false, '2026-11-01').late).toBe(false)
  })
})

test('short', () => {
  expect([short(7), short(99), short(100), short(20, false)]).toEqual(['7', '99', '99+', '20+'])
})

describe('useMarks', () => {
  /** A server that answers when it is told to; `counted` is its number, pushed apart from the answers. */
  function world(options: { counted?: number; total?: number; undoable?: boolean } = {}) {
    const connection = ref('ada')
    const items = shallowRef<readonly NotificationLike[]>(rows)
    const counted = ref(options.counted)
    const total = ref(options.total)
    const log: string[] = []
    let answer = deferred()
    const say = (name: string) => (by: string, item?: NotificationLike): Promise<void> => { log.push([by, name, item?.id].filter(Boolean).join(' ')); return answer.promise }
    const scope = effectScope()
    const marks = scope.run(() => useMarks(connection, () => items.value, () => counted.value, () => total.value, { read: say('read'), unread: options.undoable === false ? undefined : say('unread'), all: say('all') }))!
    return {
      connection, items, counted, total, marks, log, scope,
      async answer(error?: string) {
        if (error) answer.reject(new Error(error))
        else answer.resolve()
        answer = deferred()
        await new Promise((resolve) => setTimeout(resolve, 0))
      },
    }
  }

  test('the number goes down with the press, and stays down until the count of the server has caught up', async () => {
    const { marks, counted, answer, scope } = world({ counted: 5, total: 40 })
    void marks.mark(rows[0]!, true)
    expect(marks.unread.value.n).toBe(4)
    await answer()
    expect(marks.unread.value.n).toBe(4)
    counted.value = 4
    expect(marks.unread.value.n).toBe(4)
    // From here on it is the server's again.
    counted.value = 6
    expect(marks.unread.value.n).toBe(6)
    scope.stop()
  })

  test('two marks in a row do not count up again in between', async () => {
    const { marks, counted, answer, scope } = world({ counted: 5, total: 40 })
    void marks.mark(rows[0]!, true)
    void marks.mark(rows[2]!, true)
    expect(marks.unread.value.n).toBe(3)
    counted.value = 4
    expect(marks.unread.value.n).toBe(3)
    await answer()
    counted.value = 3
    expect(marks.unread.value.n).toBe(3)
    scope.stop()
  })

  test('a count that is still behind when both have been answered does not bring the higher number back', async () => {
    const { marks, counted, answer, scope } = world({ counted: 5, total: 40 })
    void marks.mark(rows[0]!, true)
    void marks.mark(rows[2]!, true)
    await answer()
    counted.value = 4
    expect(marks.unread.value.n).toBe(3)
    counted.value = 3
    counted.value = 4
    expect(marks.unread.value.n).toBe(4)
    scope.stop()
  })

  test('a mark that does not go through gives the number back and says why', async () => {
    const { marks, answer, scope } = world({ counted: 5, total: 40 })
    void marks.mark(rows[0]!, true)
    await answer('No connection')
    expect(marks.unread.value.n).toBe(5)
    expect((marks.failure.value as Error).message).toBe('No connection')
    scope.stop()
  })

  test('nothing is marked twice, and nothing as unread that cannot be', async () => {
    const { marks, log, scope } = world({ counted: 5, undoable: false })
    await marks.mark(rows[1]!, true)
    await marks.mark(rows[1]!, false)
    expect(log).toEqual([])
    scope.stop()
  })

  test('without a count the loaded rows count, and more behind them are said', () => {
    const { marks, items, total, scope } = world({ total: 40 })
    expect(marks.unread.value).toEqual({ n: 2, exact: false })
    total.value = 3
    expect(marks.unread.value).toEqual({ n: 2, exact: true })
    items.value = []
    expect(marks.unread.value.n).toBe(0)
    scope.stop()
  })

  test('all of them: the rows turn at once, a later one stays unread, and a refusal gives them back', async () => {
    const { marks, items, answer, scope } = world({ counted: 2, total: 3 })
    void marks.markAll()
    expect(rows.map(marks.isUnread)).toEqual([false, false, false])
    expect(marks.unread.value.n).toBe(0)
    // Made before the newest shown one, committed after the press.
    const later = row('z', '2026-11-02T09:59:59')
    items.value = [later, ...rows]
    expect(marks.isUnread(later)).toBe(true)
    await answer('refused')
    expect(rows.map(marks.isUnread)).toEqual([true, false, true])
    expect(marks.unread.value.n).toBe(2)
    scope.stop()
  })

  test('all of them can be taken back while each is here', async () => {
    const { marks, items, log, answer, scope } = world({ counted: 2, total: 3 })
    void marks.markAll()
    expect(marks.undoAll.value).toBeUndefined()
    await answer()
    items.value = rows.map((item) => ({ ...item, readAt: item.readAt ?? '2026-11-02T10:31:00' }))
    await answer()
    void marks.undoAll.value!()
    expect(log).toEqual(['ada all', 'ada unread a', 'ada unread c'])
    expect(marks.unread.value.n).toBe(2)
    await answer()
    items.value = rows
    await answer()
    expect(rows.map(marks.isUnread)).toEqual([true, false, true])
    expect(marks.undoAll.value).toBeUndefined()
    scope.stop()
  })

  test('older unread ones that are not loaded could not be taken back: no offer', async () => {
    const { marks, answer, scope } = world({ counted: 9, total: 40 })
    void marks.markAll()
    await answer()
    expect(marks.undoAll.value).toBeUndefined()
    scope.stop()
  })

  test('without a count nobody knows of older ones: no offer until every row is here', async () => {
    const { marks, answer, scope } = world({ total: 40 })
    void marks.markAll()
    await answer()
    expect(marks.undoAll.value).toBeUndefined()
    scope.stop()
  })

  test('pressed twice while it is on its way, all of them are asked for once', async () => {
    const { marks, log, answer, scope } = world({ total: 40 })
    void marks.markAll()
    void marks.markAll()
    expect([log, marks.marking.value]).toEqual([['ada all'], true])
    await answer()
    expect(marks.marking.value).toBe(false)
    scope.stop()
  })

  test('each mark answers for itself, whatever became of another one', async () => {
    const answers: ((error?: Error) => void)[] = []
    const scope = effectScope()
    const marks = scope.run(() => useMarks(ref('ada'), () => rows, () => 2, () => 3, {
      read: () => new Promise<void>((done, fail) => answers.push((error) => (error ? fail(error) : done()))), all: () => Promise.resolve(),
    }))!
    const both = [marks.mark(rows[0]!, true), marks.mark(rows[2]!, true)]
    answers[1]!(new Error('refused'))
    answers[0]!()
    expect((await Promise.all(both)).map((why) => (why as Error | undefined)?.message)).toEqual([undefined, 'refused'])
    scope.stop()
  })

  test('two marks on their way: the one that is refused gives back only itself, whichever is answered first', async () => {
    const answers: ((error?: Error) => void)[] = []
    const scope = effectScope()
    const marks = scope.run(() => useMarks(ref('ada'), () => rows, () => 2, () => 3, {
      read: () => new Promise<void>((done, fail) => answers.push((error) => (error ? fail(error) : done()))), unread: () => Promise.resolve(), all: () => Promise.resolve(),
    }))!
    for (const order of [[0, 1], [1, 0]]) {
      answers.length = 0
      const going = [marks.mark(rows[0]!, true), marks.mark(rows[2]!, true)]
      for (const at of order) answers[at]!(at === 0 ? new Error('no') : undefined)
      await Promise.all(going)
      expect(rows.map(marks.isUnread)).toEqual([true, false, false])
      await marks.mark(rows[2]!, false)
      expect(rows.map(marks.isUnread)).toEqual([true, false, true])
    }
    scope.stop()
  })

  test('all of them are those that stand there, too, when new ones have pushed them off the page', async () => {
    const [items, there] = [shallowRef<readonly NotificationLike[]>(rows.slice(0, 1)), shallowRef<readonly NotificationLike[]>(rows)]
    const scope = effectScope()
    const marks = scope.run(() => useMarks(ref('ada'), () => items.value, () => 2, () => 3, { read: () => Promise.resolve(), unread: () => Promise.resolve(), all: () => Promise.resolve() }, () => there.value))!
    await marks.markAll()
    expect(rows.map(marks.isUnread)).toEqual([false, false, false])
    expect(marks.undoAll.value).toBeDefined()
    scope.stop()
  })

  test('an offer to take back does not come after the panel was closed, or after another mark', async () => {
    const { marks, answer, scope } = world({ counted: 2, total: 3 })
    void marks.markAll()
    marks.forget()
    await answer()
    expect(marks.undoAll.value).toBeUndefined()
    scope.stop()
  })

  test('taken back in part: what went through is unread, and Undo stands there for the rest', async () => {
    const items = shallowRef<readonly NotificationLike[]>(rows)
    const asked: string[] = []
    let refuse = true
    const scope = effectScope()
    const marks = scope.run(() => useMarks(ref('ada'), () => items.value, () => 2, () => 3, {
      read: () => Promise.resolve(),
      unread: (_, { id }) => { asked.push(id); return refuse && id === 'c' ? Promise.reject(new Error('no')) : Promise.resolve() },
      all: () => Promise.resolve(),
    }))!
    await marks.markAll()
    await marks.undoAll.value!()
    expect(rows.map(marks.isUnread)).toEqual([true, false, false])
    expect([marks.unread.value.n, (marks.failure.value as Error).message]).toEqual([1, 'no'])
    refuse = false
    await marks.undoAll.value!()
    expect(asked).toEqual(['a', 'c', 'c'])
    expect(rows.map(marks.isUnread)).toEqual([true, false, true])
    expect(marks.undoAll.value).toBeUndefined()
    scope.stop()
  })

  test('another identity keeps nothing of it, and the answer from before changes nothing', async () => {
    const { marks, connection, counted, log, answer, scope } = world({ counted: 2, total: 3 })
    void marks.markAll()
    connection.value = 'bob'
    counted.value = 7
    expect(marks.isUnread(rows[0]!)).toBe(true)
    await answer('refused')
    expect(marks.unread.value.n).toBe(7)
    expect(marks.failure.value).toBeUndefined()
    expect(log).toEqual(['ada all'])
    scope.stop()
  })
})

describe('useHeld', () => {
  const setup = (first: NotificationLike[]) => {
    const items = ref(first)
    const reading = ref(true)
    const scope = effectScope()
    return { items, reading, scope, ...scope.run(() => useHeld(() => items.value, () => reading.value))! }
  }
  const ids = (list: readonly NotificationLike[]): string[] => list.map(({ id }) => id)
  const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

  test('a new row waits while somebody reads, and older ones that were asked for come at once', async () => {
    const { items, shown, held, arrived, letIn, scope } = setup(rows)
    items.value = [row('new'), ...rows, row('old')]
    await tick()
    expect([ids(shown.value), ids(held.value), ids(arrived.value)]).toEqual([['a', 'b', 'c', 'old'], ['new'], ['new']])
    letIn()
    expect(ids(shown.value)).toEqual(['new', 'a', 'b', 'c', 'old'])
    scope.stop()
  })
  test('what a new row pushes off the end of the page stays while somebody reads; what was removed goes', async () => {
    const { items, shown, letIn, scope } = setup(rows)
    items.value = [row('new'), rows[0]!, rows[1]!]
    await tick()
    expect(ids(shown.value)).toEqual(['a', 'b', 'c'])
    items.value = [row('newer'), row('new'), rows[0]!]
    await tick()
    expect(ids(shown.value)).toEqual(['a', 'b', 'c'])
    letIn()
    expect(ids(shown.value)).toEqual(['newer', 'new', 'a'])
    items.value = [row('newer'), row('new')]
    await tick()
    expect(ids(shown.value)).toEqual(['newer', 'new'])
    scope.stop()
  })
  test('a new one that newer ones push off the page still waits', async () => {
    const { items, shown, held, scope } = setup([row('a'), row('b')])
    for (const page of [['x', 'a'], ['y', 'x'], ['z', 'y']]) {
      items.value = page.map((id) => row(id))
      await tick()
      expect(ids(shown.value)).toEqual(['a', 'b'])
    }
    expect(ids(held.value)).toEqual(['z', 'y'])
    scope.stop()
  })
  test('a whole page of new ones waits as well: the rows somebody reads stay', async () => {
    const { items, shown, held, scope } = setup(rows)
    items.value = [row('x'), row('y'), row('z')]
    await tick()
    expect([ids(shown.value), ids(held.value)]).toEqual([['a', 'b', 'c'], ['x', 'y', 'z']])
    scope.stop()
  })
  test('the first answer is no news, the first one after it is, and nothing of it is there for the next person', async () => {
    const items = ref<NotificationLike[]>([])
    const [whose, loaded] = [ref('ada'), ref(false)]
    const scope = effectScope()
    const { arrived, shown } = scope.run(() => useHeld(() => items.value, () => true, () => whose.value, () => loaded.value))!
    items.value = rows
    loaded.value = true
    await tick()
    expect(ids(arrived.value)).toEqual([])
    items.value = [row('new'), ...rows]
    await tick()
    expect(ids(arrived.value)).toEqual(['new'])
    whose.value = 'bob'
    expect(arrived.value).toEqual([])
    loaded.value = false
    items.value = []
    await tick()
    loaded.value = true
    await tick()
    items.value = [row('first')]
    await tick()
    expect([ids(shown.value), ids(arrived.value)]).toEqual([['first'], ['first']])
    scope.stop()
  })
  test('it comes at once where nobody reads, or where there was nothing to read', async () => {
    const { items, reading, shown, scope } = setup([])
    items.value = [row('first')]
    await tick()
    expect(ids(shown.value)).toEqual(['first'])
    items.value = [row('second'), row('first')]
    await tick()
    expect(ids(shown.value)).toEqual(['first'])
    reading.value = false
    await tick()
    expect(ids(shown.value)).toEqual(['second', 'first'])
    scope.stop()
  })
})
