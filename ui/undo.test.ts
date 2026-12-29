// undo: one step per change, one offer at a time, and what happens when the way back fails.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { key, mount, settle } from '../scripts/test/mount'
import { NetworkError } from '../demo/src/api/runtime'
import Dialog from './Dialog/Dialog.vue'
import { useSubmit } from './submit'
import { toasts } from './Toast/toast'
import { provideUndo, together, useUndo, type Undo } from './undo'

beforeEach(() => void toasts.splice(0))
afterEach(() => void toasts.splice(0))
const refusal = (message = 'x', status = 409) => Object.assign(new Error(message), { status })

/** An application with its history, and the store it changes: a set of archived receipts. */
function app() {
  let history!: Undo
  const archived = ref<string[]>([])
  const calls: string[] = []
  const open = ref(false)
  const view = mount(defineComponent(() => {
    provideUndo()
    const Page = defineComponent(() => { history = useUndo(); return () => h('main', [h('input'), h(Dialog, { modelValue: open.value, title: 'Receipt' })]) })
    return () => h(Page)
  }))
  const archive = (id: string): Promise<string> => { calls.push(`archive ${id}`); archived.value = [...archived.value, id]; return Promise.resolve(id) }
  const restore = (id: string): Promise<void> => { calls.push(`restore ${id}`); archived.value = archived.value.filter((one) => one !== id); return Promise.resolve() }
  return {
    history, archived, calls, open, view, archive, restore,
    put: (id: string) => history.change({ text: `${id} archived`, do: () => archive(id), undo: restore }),
    offer: () => toasts.map((toast) => [toast.detail ? `${toast.message} ${toast.detail}` : toast.message, toast.action?.label, toast.variant, toast.remaining]),
    press: (name: string, init: KeyboardEventInit = {}, target: Element = document.body) => { key(target, name, { ctrlKey: true, ...init }); return settle(2) },
  }
}

describe('a change', () => {
  test('a name in quotation marks has single ones inside the marks of the message', async () => {
    const { history, offer } = app()
    await history.change({ text: '“Season posters A2, two colours” deleted', do: () => undefined, undo: () => undefined })
    await history.undo()
    expect(offer()[0]![0]).toBe('Undone: “‘Season posters A2, two colours’ deleted”')
    await history.change({ text: '„Plakate A2“ gelöscht', do: () => Promise.reject(refusal('x')), undo: () => undefined })
    expect(offer().at(-1)![0]).toStartWith('Not done: “‚Plakate A2‘ gelöscht”')
  })
  test('happens in the press itself, is offered back for ten seconds, and goes back with one press', async () => {
    const { history, archived, put, offer } = app()
    const going = put('R-1')
    expect(archived.value).toEqual(['R-1'])
    expect(await going).toBe(true)
    expect(offer()).toEqual([['R-1 archived', 'Undo', 'neutral', 10_000]])
    expect([history.undoable.value, history.redoable.value]).toEqual(['R-1 archived', undefined])
    toasts[0]!.action!.run()
    await settle(2)
    expect(archived.value).toEqual([])
    expect(offer()).toEqual([['Undone: “R-1 archived”', 'Redo', 'neutral', 10_000]])
    expect([history.undoable.value, history.redoable.value]).toEqual([undefined, 'R-1 archived'])
  })
  test('can lead to where the thing went; taken back it leads nowhere', async () => {
    const { history } = app()
    await history.change({ text: 'R-1 filed in 2027', link: { text: '2027', to: '/2027' }, do: () => 1, undo: () => undefined })
    expect(toasts[0]!.link).toEqual({ text: '2027', to: '/2027' })
    toasts[0]!.action!.run()
    await settle(2)
    expect(toasts[0]!.link).toBeUndefined()
  })
  test('that follows another replaces its offer; the keys reach both, the last one first', async () => {
    const { archived, put, offer, press } = app()
    await put('R-1')
    await put('R-2')
    expect(offer().map(([message]) => message)).toEqual(['R-2 archived'])
    await press('z')
    expect(archived.value).toEqual(['R-1'])
    await press('z')
    expect(archived.value).toEqual([])
    await press('z')
    expect(archived.value).toEqual([])
  })
  test('that has moved on is no longer offered, and the keys pass over it to the one before', async () => {
    const { history, archived, put, offer, press, restore } = app()
    const shredded = ref(false)
    await put('R-1')
    await history.change({ text: 'R-2 archived', do: () => { archived.value = [...archived.value, 'R-2'] }, undo: () => restore('R-2'), over: () => shredded.value })
    expect(offer().map(([message]) => message)).toEqual(['R-2 archived'])
    shredded.value = true
    await settle(2)
    expect(offer()).toEqual([])
    expect(history.undoable.value).toBe('R-1 archived')
    await press('z')
    expect(archived.value).toEqual(['R-2'])
  })
  test('that is on its way back moves the record itself: it is not over, and can be done again', async () => {
    const { history, press } = app()
    const status = ref('confirmed')
    let arrive!: () => void
    await history.change({ text: 'Order confirmed', do: () => { status.value = 'confirmed' }, undo: () => { status.value = 'open'; return new Promise<void>((resolve) => (arrive = resolve)) }, over: () => status.value !== 'confirmed' })
    await press('z')
    await settle(2)
    arrive()
    await settle(2)
    expect([history.undoable.value, history.redoable.value]).toEqual([undefined, 'Order confirmed'])
  })
  test('is done again with Shift, or with Y, and can go back once more', async () => {
    const { archived, calls, put, press } = app()
    await put('R-1')
    await put('R-2')
    await press('z')
    await press('z')
    await press('Z', { shiftKey: true })
    expect(archived.value).toEqual(['R-1'])
    await press('y')
    expect(archived.value).toEqual(['R-1', 'R-2'])
    await press('z')
    expect(archived.value).toEqual(['R-1'])
    expect(calls.slice(-3)).toEqual(['archive R-1', 'archive R-2', 'restore R-2'])
  })
  test('gives the way back what the last run answered: a new id after doing it again', async () => {
    const { history } = app()
    let id = 0
    const taken: number[] = []
    await history.change({ text: 'Order created', do: () => ++id, undo: (created) => void taken.push(created) })
    await history.undo()
    await history.redo()
    await history.undo()
    expect(taken).toEqual([1, 2])
  })
  test('is named by its last run, and says in words of its own what stands once it was taken back', async () => {
    const { history, offer } = app()
    let id = 40
    await history.change({ get text() { return `Order ${id} created` }, get undone() { return `Order ${id} deleted` }, do: () => ++id, undo: () => undefined })
    await history.undo()
    expect(offer()[0]!.slice(0, 2)).toEqual(['Order 41 deleted', 'Redo'])
    await history.redo()
    expect([offer()[0]![0], history.undoable.value]).toEqual(['Order 42 created', 'Order 42 created'])
  })
  test('says what the last run answered: taken back it does not say what followed from it', async () => {
    const { history, offer } = app()
    let [runs, said] = [0, '']
    await history.change({ get text() { return said }, do: () => void (said = `Order moved. ${(runs += 1)} late.`), undo: () => void (said = 'Order moved.') })
    await history.undo()
    expect(offer()[0]![0]).toContain('Order moved.')
    expect(offer()[0]![0]).not.toContain('late')
    await history.redo()
    expect(offer()[0]![0]).toBe('Order moved. 2 late.')
  })
  test('ends what could be done again', async () => {
    const { history, put } = app()
    await put('R-1')
    await history.undo()
    await put('R-2')
    expect(history.redoable.value).toBeUndefined()
  })
  test('that is still on its way is the one a press takes back', async () => {
    const { history, put, calls } = app()
    await put('R-1')
    let arrive!: () => void
    const slow = history.change({ text: 'slow', do: () => new Promise<void>((resolve) => (arrive = resolve)), undo: () => void calls.push('back slow') })
    const back = history.undo()
    await settle(1)
    expect(calls).toEqual(['archive R-1'])
    arrive()
    await Promise.all([slow, back])
    expect([calls.at(-1), history.undoable.value]).toEqual(['back slow', 'R-1 archived'])
  })
  test('is taken back by its own offer, also while another one is on its way', async () => {
    const { history, put, calls, archived } = app()
    await put('R-1')
    let arrive!: () => void
    const slow = history.change({ text: 'slow', do: () => new Promise<void>((resolve) => (arrive = resolve)), undo: () => void calls.push('back slow') })
    toasts[0]!.action!.run()
    await settle(2)
    expect(archived.value).toEqual([])
    arrive()
    await slow
    await settle(2)
    expect(calls).toEqual(['archive R-1', 'restore R-1'])
    expect(history.undoable.value).toBe('slow')
  })
})

test('a change that takes its own button away leaves the focus on the next one', async () => {
  const rows = ref(['R-1', 'R-2', 'R-3'])
  const { root } = mount(defineComponent(() => {
    const { change } = provideUndo()
    const archive = (id: string) => change({ text: `${id} archived`, do: () => (rows.value = rows.value.filter((row) => row !== id)), undo: () => undefined })
    return () => h('ul', rows.value.map((id) => h('li', { key: id }, h('button', { id, onClick: () => archive(id) }, 'Archive'))))
  }))
  root.querySelector<HTMLElement>('#R-2')!.focus()
  root.querySelector<HTMLElement>('#R-2')!.click()
  await settle(2)
  expect(document.activeElement!.id).toBe('R-3')
})

describe('a press means what stood there when it was pressed', () => {
  /** A change that answers when the test lets it. */
  const slow = (history: Undo, calls: string[], text = 'slow') => {
    let answer!: (failure?: Error) => void
    const went = history.change({ text, do: () => new Promise<void>((resolve, reject) => { answer = (failure) => (failure ? reject(failure) : resolve()) }), undo: () => void calls.push(`back ${text}`) })
    return { went, answer }
  }
  test('one on its way that is refused takes the press with it: the step before it stays', async () => {
    const { history, put, calls, archived } = app()
    await put('R-1')
    const { went, answer } = slow(history, calls)
    const back = history.undo()
    answer(refusal('It is locked.'))
    expect(await went).toBe(false)
    await back
    expect([archived.value, history.undoable.value]).toEqual([['R-1'], 'R-1 archived'])
    await history.undo()
    expect(archived.value).toEqual([])
  })
  test('the offer of a toast takes back what it names, not what came after it', async () => {
    const { history, put, calls, archived } = app()
    await put('R-1')
    const { action } = toasts[0]!
    const { went, answer } = slow(history, calls)
    action!.run()
    answer()
    await went
    await settle(2)
    expect([archived.value, calls.includes('back slow'), history.undoable.value]).toEqual([[], false, 'slow'])
  })
  test('the last thing done is meant, also when one before it still takes its time; its answer changes neither that nor the offer', async () => {
    const { history, put, calls, archived, offer } = app()
    const { went, answer } = slow(history, calls)
    await put('R-2')
    answer()
    await went
    expect(offer().map(([message]) => message)).toEqual(['R-2 archived'])
    await history.undo()
    expect([archived.value, calls.includes('back slow'), history.undoable.value]).toEqual([[], false, 'slow'])
    await history.undo()
    expect(calls.at(-1)).toBe('back slow')
  })
  test('taken back and done again in one go: the second key waits for the first', async () => {
    const { put, calls, archived, press } = app()
    await put('R-1')
    key(document.body, 'z', { ctrlKey: true })
    expect(key(document.body, 'Z', { ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(true)
    await press('F9')
    expect([archived.value, calls]).toEqual([['R-1'], ['archive R-1', 'restore R-1', 'archive R-1']])
  })
  test('the button names what it takes back, also while that is still on its way', async () => {
    const { history, calls, put } = app()
    await put('R-1')
    const { went, answer } = slow(history, calls)
    expect(history.undoable.value).toBe('slow')
    answer(refusal())
    await went
    expect(history.undoable.value).toBe('R-1 archived')
  })
  test('taken back before the server had answered: no dead offer meanwhile, and it can be done again', async () => {
    const { history, calls, offer } = app()
    const { went, answer } = slow(history, calls)
    const back = history.undo()
    answer()
    await Promise.all([went, back])
    expect([offer().map(([message, action]) => [message, action]), history.redoable.value]).toEqual([[['Undone: “slow”', 'Redo']], 'slow'])
    toasts[0]!.action!.run()
    await settle(1)
    expect(history.undoable.value).toBe('slow')
  })
  test('a slow one that was begun before does not end what can be done again', async () => {
    const { history, calls, put } = app()
    const { went, answer } = slow(history, calls)
    await put('R-1')
    await history.undo()
    answer()
    await went
    expect([history.undoable.value, history.redoable.value]).toEqual(['slow', 'R-1 archived'])
  })
  test('taken back and done again, and another change is through before either: it is done again all the same, and the later offer stays', async () => {
    const { history, archived, archive, put, offer, calls } = app()
    let answer!: () => void
    await history.change({ text: 'R-1 archived', do: () => archive('R-1'), undo: () => { calls.push('restore R-1'); archived.value = []; return new Promise<void>((resolve) => { answer = resolve }) } })
    const back = history.undo()
    const again = history.redo()
    await settle(1)
    await put('R-2')
    answer()
    await Promise.all([back, again])
    expect(archived.value).toEqual(['R-2', 'R-1'])
    expect(offer().map(([message, action]) => [message, action])).toEqual([['R-2 archived', 'Undo']])
    expect([history.undoable.value, history.redoable.value]).toEqual(['R-2 archived', undefined])
  })
  test('a change that is through while another is done again: that one stays a step, and a try that got no answer can be repeated', async () => {
    const { history, archive, restore, put, calls } = app()
    let fail!: () => void
    let tries = 0
    await history.change({ text: 'R-1 archived', do: () => (tries++ === 1 ? new Promise<string>((_, reject) => { fail = () => reject(new NetworkError('gone')) }) : archive('R-1')), undo: () => restore('R-1') })
    await history.undo()
    const again = history.redo()
    await settle(1)
    await put('R-2')
    fail()
    await again
    toasts.find(({ action }) => action?.label === 'Retry')!.action!.run()
    await settle(2)
    expect(calls.at(-1)).toBe('archive R-1')
    expect(history.undoable.value).toBe('R-1 archived')
  })
  test('done again and then taken back, pressed one after the other at once', async () => {
    const { history, put, calls } = app()
    await put('R-1')
    await put('R-2')
    await history.undo()
    await Promise.all([history.redo(), history.undo()])
    expect(calls.slice(-2)).toEqual(['archive R-2', 'restore R-2'])
    expect(history.undoable.value).toBe('R-1 archived')
  })
  test('taken back, done again and taken back at once, and the first of them gets no answer: the last one says where it stands', async () => {
    const { history, archived, archive, restore } = app()
    let tries = 0
    await history.change({ text: 'R-1 archived', do: () => archive('R-1'), undo: (id) => (tries++ === 0 ? Promise.reject(new NetworkError('gone')) : restore(id)) })
    await Promise.all([history.undo(), history.redo(), history.undo()])
    expect([archived.value, history.undoable.value, history.redoable.value]).toEqual([[], undefined, 'R-1 archived'])
    toasts.find(({ action }) => action?.label === 'Redo')!.action!.run()
    await settle(2)
    expect([archived.value, history.undoable.value]).toEqual([['R-1'], 'R-1 archived'])
  })
  test('forgotten while many go back: the rest of them stays, nothing goes on in the name of the next one who signs in', async () => {
    const { history } = app()
    const back: string[] = []
    let answer!: () => void
    await history.change({ text: '3 archived', ...together(['A', 'B', 'C'], (id) => id, (id) => { back.push(id); return new Promise<void>((resolve) => { answer = resolve }) }) })
    void history.undo()
    await settle(1)
    history.clear()
    answer()
    await settle(2)
    expect(back).toEqual(['C'])
  })
  test('under a dialog never what goes on behind it, however often it is pressed', async () => {
    const { history, calls, put, open, view, press, archived } = app()
    const { went, answer } = slow(history, calls)
    open.value = true
    await settle(2)
    const dialog = view.root.querySelector('dialog')!
    await press('z', {}, dialog)
    await put('R-1')
    void press('z', {}, dialog)
    await press('z', {}, dialog)
    answer()
    await went
    await settle(2)
    expect([archived.value, calls.includes('back slow')]).toEqual([[], false])
  })
})

describe('three quick presses', () => {
  test('are three steps, one after the other', async () => {
    const { history, calls, put } = app()
    for (const id of ['R-1', 'R-2', 'R-3']) await put(id)
    await Promise.all([history.undo(), history.undo(), history.undo()])
    expect(calls.slice(3)).toEqual(['restore R-3', 'restore R-2', 'restore R-1'])
  })
})

describe('many at once', () => {
  test('one of many whose answer was lost is sent again with the same key, so that the server says what it had done', async () => {
    const { history, archived } = app()
    /** What the server has answered, by the key of the call. */
    const known = new Map<string, string>()
    const asked: [string, string][] = []
    let lost = true
    const act = (id: string, key: string): string => {
      asked.push([id, key])
      if (!known.has(key)) { known.set(key, `undo ${id}`); archived.value = [...archived.value, id] }
      if (id === 'B' && lost) { lost = false; throw new NetworkError('gone') }
      return known.get(key)!
    }
    const back: string[] = []
    const takeBack = (id: string, token: string): void => { back.push(token); archived.value = archived.value.filter((one) => one !== id) }
    expect(await history.change({ text: '2 archived', ...together(['A', 'B'], act, takeBack) })).toBe(false)
    expect([archived.value, back]).toEqual([['B'], ['undo A']])
    toasts.find(({ action }) => action?.label === 'Retry')!.action!.run()
    await settle(2)
    expect(asked.map(([id]) => id)).toEqual(['A', 'B', 'A', 'B'])
    expect([asked[1]![1] === asked[3]![1], asked[0]![1] === asked[2]![1]]).toEqual([true, false])
    await history.undo()
    expect([archived.value, back]).toEqual([[], ['undo A', 'undo B', 'undo A']])
  })
  test('are one step, there and back; back in the opposite order', async () => {
    const { history, archived, calls, archive, restore, offer } = app()
    const ids = ['R-1', 'R-2', 'R-3']
    await history.change({ text: '3 receipts archived', ...together(ids, archive, restore) })
    expect(offer().length).toBe(1)
    await history.undo()
    expect([archived.value, calls.slice(3), history.undoable.value]).toEqual([[], ['restore R-3', 'restore R-2', 'restore R-1'], undefined])
    await history.redo()
    expect(archived.value).toEqual(ids)
  })
  test('happen all or not at all', async () => {
    const { history, archived, archive, restore, offer } = app()
    const went = await history.change({ text: '3 receipts archived', ...together(['R-1', 'R-2', 'R-3'], (id) => (id === 'R-2' ? Promise.reject(refusal('R-2 is locked.')) : archive(id)), restore) })
    expect([went, archived.value, history.undoable.value]).toEqual([false, [], undefined])
    expect(offer()).toEqual([['Not done: “3 receipts archived” R-2 is locked.', undefined, 'danger', Infinity]])
  })
  test('where one is refused and another does not go back, it says how many stand and takes those back', async () => {
    const { history, archived, archive, restore, offer } = app()
    let down = true
    const went = await history.change({ text: '3 receipts archived', ...together(['R-1', 'R-2', 'R-3'], (id) => (id === 'R-2' ? Promise.reject(new NetworkError('gone')) : archive(id)), (id) => { if (down && id === 'R-3') throw new NetworkError('gone'); return restore(id) }) })
    // R-1 went back, though R-3 before it did not.
    expect([went, archived.value]).toEqual([false, ['R-3']])
    expect(offer()).toEqual([['Only 1 of 3 done: “3 receipts archived” The server did not answer. Check the connection and try again.', 'Undo', 'danger', Infinity]])
    down = false
    toasts[0]!.action!.run()
    await settle(2)
    expect(archived.value).toEqual([])
  })
  test('are those that were chosen, also when the list holds others by now', async () => {
    const { history, archived, archive, restore } = app()
    const ticked = ['R-1', 'R-2']
    await history.change({ text: '2 receipts archived', ...together(ticked, archive, restore) })
    await history.undo()
    ticked.splice(0, 2, 'R-9')
    await history.redo()
    expect(archived.value).toEqual(['R-1', 'R-2'])
  })
  test('of which only a part stands: taken back it is over, and not done again as a whole', async () => {
    const { history, archive, restore, archived, offer } = app()
    const act = (id: string) => (id === 'R-2' ? Promise.reject(refusal('R-2 is locked.')) : archive(id))
    let stuck = true
    const takeBack = (id: string) => (id === 'R-3' && stuck ? Promise.reject(refusal('Not now.')) : restore(id))
    expect(await history.change({ text: '3 receipts archived', ...together(['R-1', 'R-2', 'R-3'], act, takeBack) })).toBe(false)
    expect([archived.value, history.undoable.value]).toEqual([['R-3'], 'Only 1 of 3 done: “3 receipts archived”'])
    stuck = false
    await history.undo()
    expect([archived.value, history.undoable.value, history.redoable.value]).toEqual([[], undefined, undefined])
    expect(offer()).toEqual([['Undone. Nothing is left of “3 receipts archived”', undefined, 'neutral', 10_000]])
  })
  test('one that is refused on the way back does not hold up the others', async () => {
    const { history, archive, restore, archived, offer } = app()
    await history.change({ text: '3 receipts archived', ...together(['R-1', 'R-2', 'R-3'], archive, (id) => (id === 'R-2' ? Promise.reject(refusal('R-2 is booked.')) : restore(id))) })
    await history.undo()
    expect([archived.value, history.undoable.value]).toEqual([['R-2'], undefined])
    expect(offer()).toEqual([['Only 2 of 3 undone: “3 receipts archived” R-2 is booked.', undefined, 'danger', Infinity]])
  })
  test('say after a second try how many of all are back', async () => {
    const { history, archive, restore, offer } = app()
    let away = true
    const takeBack = (id: string) => (id === 'R-2' && away ? Promise.reject(new NetworkError('gone')) : id === 'R-1' ? Promise.reject(refusal('R-1 is booked.')) : restore(id))
    await history.change({ text: '3 receipts archived', ...together(['R-1', 'R-2', 'R-3'], archive, takeBack) })
    await history.undo()
    expect(offer()[0]![0]).toStartWith('Only 1 of 3 undone')
    away = false
    toasts[0]!.action!.run()
    await settle(3)
    expect(offer().map(([message]) => message)).toEqual(['Only 2 of 3 undone: “3 receipts archived” R-1 is booked.'])
  })
  test('of which only a part stood: the way back counts those, not what never happened', async () => {
    const { history, archive, restore, offer } = app()
    const act = (id: string) => (id === 'R-1' ? Promise.reject(refusal('R-1 is locked.')) : archive(id))
    let first = true
    // First nothing goes back, then one of the two.
    const takeBack = (id: string) => (first || id === 'R-2' ? Promise.reject(refusal(`${id} is booked.`)) : restore(id))
    await history.change({ text: '3 receipts archived', ...together(['R-1', 'R-2', 'R-3'], act, takeBack) })
    expect(offer()[0]![0]).toStartWith('Only 2 of 3 done')
    first = false
    await history.undo()
    expect(offer()[0]![0]).toStartWith('Only 1 of 2 undone')
  })
  test('go on where the way back stopped', async () => {
    const { history, archive, restore, archived } = app()
    let fail = true
    const calls: string[] = []
    await history.change({ text: '3 receipts archived', ...together(['R-1', 'R-2', 'R-3'], archive, (id) => { calls.push(id); if (id === 'R-2' && fail) throw new NetworkError('gone'); return restore(id) }) })
    await history.undo()
    expect(archived.value).toEqual(['R-1', 'R-2'])
    fail = false
    await history.undo()
    expect([archived.value, calls]).toEqual([[], ['R-3', 'R-2', 'R-2', 'R-1']])
  })
})

describe('when it fails', () => {
  test('a change says why, offers another try, and leaves nothing to take back', async () => {
    const { history, archive, archived, offer } = app()
    let fail = true
    const going = history.change({ text: 'R-1 archived', do: () => { if (fail) throw new NetworkError('gone'); return archive('R-1') }, undo: () => undefined })
    expect(await going).toBe(false)
    expect(offer()).toEqual([['Not done: “R-1 archived” The server did not answer. Check the connection and try again.', 'Retry', 'danger', Infinity]])
    expect(history.undoable.value).toBeUndefined()
    fail = false
    toasts[0]!.action!.run()
    await settle(2)
    expect([archived.value, history.undoable.value]).toEqual([['R-1'], 'R-1 archived'])
  })
  test('stays to be read when the next press goes through, and goes once its own try did', async () => {
    const { history, put, archived, offer } = app()
    await put('R-1')
    let away = true
    await history.change({ text: 'R-2 archived', do: () => undefined, undo: () => { if (away) throw new NetworkError('gone') } })
    await Promise.all([history.undo(), history.undo()])
    expect([archived.value, offer().map(([message, action]) => [message, action])]).toEqual([[], [['Not undone: “R-2 archived” The server did not answer. Check the connection and try again.', 'Retry'], ['Undone: “R-1 archived”', 'Redo']]])
    away = false
    await history.undo()
    expect(offer().map(([message]) => message)).toEqual(['Undone: “R-2 archived”'])
  })
  test('says it in words of its own', async () => {
    const { history, offer } = app()
    await history.change({ text: 'R-1 archived', failed: 'R-1 could not be archived', do: () => Promise.reject(refusal('It is locked.')), undo: () => undefined })
    expect(offer()[0]![0]).toBe('R-1 could not be archived It is locked.')
  })
  test('whose text comes with the answer says only the reason when there is none', async () => {
    const { history, offer } = app()
    let text = ''
    const change = (run: () => Promise<unknown>) => history.change({ get text() { return text }, do: run, undo: () => undefined })
    expect(await change(() => Promise.reject(refusal('MO-2212 starts on 18 Jan.')))).toBe(false)
    expect(offer()).toEqual([['MO-2212 starts on 18 Jan.', undefined, 'danger', Infinity]])
    toasts.splice(0)
    await change(async () => { text = 'MO-2209 released' })
    expect(offer()[0]![0]).toBe('MO-2209 released')
  })
  test('inside a form the form says it, not a toast', async () => {
    const { history, offer } = app()
    let error = ''
    mount(defineComponent(() => {
      const job = useSubmit(() => history.change({ text: 'Sent back', do: () => Promise.reject(refusal('Somebody approved it already.')), undo: () => undefined, onFailure: 'throw' }))
      void job.submit().then(() => (error = job.error.value))
      return () => h('p')
    }))
    await settle(3)
    expect([error, offer()]).toEqual(['Somebody approved it already.', []])
  })
  test('the way back without an answer stays, and can be tried again', async () => {
    const { history, put, restore, offer } = app()
    await put('R-1')
    let fail = true
    await history.change({ text: 'R-2 archived', do: () => 'R-2', undo: (id) => { if (fail) throw new NetworkError('gone'); return restore(id) } })
    await history.undo()
    expect(offer()).toEqual([['Not undone: “R-2 archived” The server did not answer. Check the connection and try again.', 'Retry', 'danger', Infinity]])
    expect(history.undoable.value).toBe('R-2 archived')
    fail = false
    toasts[0]!.action!.run()
    await settle(2)
    expect([history.undoable.value, history.redoable.value]).toEqual(['R-1 archived', 'R-2 archived'])
  })
  test('doing it again without an answer offers another try, until something new makes it a past that never was', async () => {
    const { history, put, restore, offer } = app()
    let fail = false
    await history.change({ text: 'R-2 archived', do: () => { if (fail) throw new NetworkError('gone'); return 'R-2' }, undo: restore })
    await history.undo()
    fail = true
    await history.redo()
    expect(offer().map(([message, action]) => [String(message).slice(0, 13), action])).toEqual([['Not done agai', 'Retry']])
    await put('R-1')
    expect(offer().map(([message, action]) => [message, action])).toEqual([['R-1 archived', 'Undo']])
  })
  test('a way back that was refused is gone, and the step before it is the next', async () => {
    const { history, put, offer } = app()
    await put('R-1')
    await history.change({ text: 'Return filed', do: () => undefined, undo: () => Promise.reject(refusal('November is closed.')) })
    await history.undo()
    expect(offer()).toEqual([['Not undone: “Return filed” November is closed.', undefined, 'danger', Infinity]])
    expect([history.undoable.value, history.redoable.value]).toEqual(['R-1 archived', undefined])
  })
})

describe('the keys', () => {
  test('belong to the text in a field', async () => {
    const { archived, put, press, view } = app()
    await put('R-1')
    const field = view.root.querySelector('input')!
    field.focus()
    const type = (value: string): void => { field.value = value; field.dispatchEvent(new InputEvent('input', { bubbles: true })) }
    type('4471')
    await press('z', {}, field)
    // Emptied by the person, it can bring back what stood there.
    type('')
    await press('z', {}, field)
    expect(archived.value).toEqual(['R-1'])
  })
  test('mean the application where the browser has nothing to take back: a field the page has emptied, a list to choose from', async () => {
    const { archived, put, press, view } = app()
    const field = view.root.querySelector('input')!
    field.focus()
    await put('R-1')
    await press('z', {}, field)
    expect(archived.value).toEqual([])
    await press('y', {}, field)
    expect(archived.value).toEqual(['R-1'])
    // A number was scanned, and the page took it.
    field.value = '4471'
    field.dispatchEvent(new InputEvent('input', { bubbles: true }))
    field.value = ''
    await press('z', {}, field)
    expect(archived.value).toEqual([])
    const select = document.body.appendChild(document.createElement('select'))
    select.focus()
    await press('y', {}, select)
    expect(archived.value).toEqual(['R-1'])
    select.remove()
  })
  test('under a dialog take back only what was done in it', async () => {
    const { archived, put, press, open, view } = app()
    await put('R-1')
    open.value = true
    await settle(2)
    const dialog = view.root.querySelector('dialog')!
    await press('z', {}, dialog)
    expect(archived.value).toEqual(['R-1'])
    await put('R-2')
    await press('z', {}, dialog)
    expect(archived.value).toEqual(['R-1'])
    open.value = false
    await settle(2)
    await press('z')
    expect(archived.value).toEqual([])
  })
  test('in the same dialog, opened again for another record, nothing of the time before', async () => {
    const { history, archived, put, press, open, view } = app()
    open.value = true
    await settle(2)
    await put('R-1')
    open.value = false
    await settle(2)
    open.value = true
    await settle(2)
    await press('z', {}, view.root.querySelector('dialog')!)
    expect([archived.value, history.undoable.value]).toEqual([['R-1'], undefined])
  })
})

test('the way back takes what the way there answered, or it does not compile', async () => {
  const { history } = app()
  // @ts-expect-error the id is a number
  await history.change({ text: 'Order created', do: () => Promise.resolve(7), undo: (id: string) => id })
  // @ts-expect-error a change without a way back is none
  const half: Parameters<typeof history.change>[0] = { text: 'Paid', do: () => 7 }
  expect(half.text).toBe('Paid')
})

test('clear forgets both ways and the offer', async () => {
  const { history, put } = app()
  await put('R-1')
  await put('R-2')
  await history.undo()
  history.clear()
  expect([history.undoable.value, history.redoable.value, toasts.length]).toEqual([undefined, undefined, 0])
})

test('what was on its way when it was cleared stays out of the new history', async () => {
  const { history, archived, archive, restore } = app()
  let arrive!: () => void
  const late = history.change({ text: 'late', do: async () => { await new Promise<void>((resolve) => (arrive = resolve)); return archive('R-1') }, undo: restore })
  history.clear()
  arrive()
  expect(await late).toBe(true)
  expect([archived.value, history.undoable.value, toasts.length]).toEqual([['R-1'], undefined, 0])
})

test('what fails after it was cleared is said, and not offered again; nobody waits for it', async () => {
  const { history, put, archived, offer } = app()
  let refuse!: (failure: Error) => void
  const late = history.change({ text: 'late', do: () => new Promise((_, reject) => (refuse = reject)), undo: () => undefined })
  void history.undo()
  history.clear()
  await put('R-1')
  await history.undo()
  expect(archived.value).toEqual([])
  refuse(new NetworkError('gone'))
  expect(await late).toBe(false)
  // Beside the offer of the history of now, not in its place.
  expect(offer().map(([message, action]) => [message, action])).toEqual([['Undone: “R-1 archived”', 'Redo'], ['Not done: “late” The server did not answer. Check the connection and try again.', undefined]])
})

test('goes with its application: no offer, no keys, nothing said later', async () => {
  const { history, put, view, archived, press } = app()
  await put('R-1')
  const late = history.change({ text: 'late', do: () => Promise.resolve(), undo: () => undefined })
  view.unmount()
  await late
  await press('z')
  expect([toasts.length, archived.value]).toEqual([0, ['R-1']])
})

test('without a history says what is missing', () => {
  const quiet = console.warn
  console.warn = () => undefined
  try {
    expect(() => mount(defineComponent(() => { useUndo(); return () => h('p') }))).toThrow('call provideUndo()')
  } finally {
    console.warn = quiet
  }
})
