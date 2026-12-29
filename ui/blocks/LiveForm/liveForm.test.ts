// useLiveForm under the real runtime against the fake engine (latency 0): the socket records
// every frame the runtime sends, and may drop one to lose a call's answer or change it on the way.

import { describe, expect, jest, test } from 'bun:test'
import { effectScope, ref } from 'vue'
import { NetworkError, createLivePair, type RequestFrame } from '@/api/runtime'
import { calls, live, type Customer, type UpdateCustomer } from '@/fake/api'
import { createFakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import { useLiveForm } from './liveForm'

/** One task: settle runs one task after the leave (after the click that ends a press). */
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

async function eventually(what: string, condition: () => boolean): Promise<void> {
  const deadline = Date.now() + 2000
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting until ${what}`)
    await new Promise((resolve) => setTimeout(resolve, 2))
  }
}

/** A loaded form over the first customer; `drop` keeps a frame from reaching the engine, and may change it. */
async function setup(drop: (frame: RequestFrame) => boolean = () => false, by = () => 'Mirela Popescu', record = ref('')) {
  const engine = createFakeEngine(starter, { latency: 0 })
  const sent: RequestFrame[] = []
  class Recording extends engine.WebSocket {
    override send(data: string): void {
      const frame = JSON.parse(data) as RequestFrame
      sent.push(frame)
      if (!drop(frame)) super.send(JSON.stringify(frame))
    }
  }
  const pair = createLivePair({
    identity: () => 'demo:ada',
    client: { baseURL: 'http://fake/api/v1', fetch: engine.fetch },
    connection: { url: 'ws://fake/api/v1/socket', WebSocket: Recording, requestTimeout: 50 },
  })
  const id = record.value = (engine.store.tables.customers[0] as Customer).id
  const scope = effectScope()
  const form = scope.run(() => useLiveForm({
    target: live['customers.item'],
    params: () => ({ id: record.value }),
    call: calls.updateCustomer,
    pick: (customer: Customer): UpdateCustomer => ({ name: customer.name, email: customer.email, country: customer.country }),
    by,
    connection: pair.connection,
  }))
  if (form === undefined) throw new Error('no form')
  await eventually('the record arrived', () => form.fields.name !== undefined)
  const calledWith = () => sent.filter((frame) => frame.op === 'call')
  const stop = () => {
    scope.stop()
    pair.end()
  }
  return { engine, form, id, calledWith, stop }
}

describe('useLiveForm', () => {
  test('save sends only the touched fields and settles them', async () => {
    const { engine, form, id, calledWith, stop } = await setup()
    form.fields.name = 'Ada Lovelace'
    expect(form.touched.value).toEqual(['name'])
    expect(form.dirty.value).toBe(true)
    expect(await form.save()).toBe(true)
    expect(calledWith().map((frame) => frame.body)).toEqual([{ name: 'Ada Lovelace' }])
    expect(engine.store.tables.customers.find((customer) => customer.id === id)?.name).toBe('Ada Lovelace')
    expect(form.touched.value).toEqual([])
    stop()
  })

  test('a push refills the untouched fields; a touched one keeps its text and shows the conflict', async () => {
    const { engine, form, id, stop } = await setup()
    form.fields.name = 'Mine'
    engine.store.update('customers', id, { name: 'Theirs', email: 'theirs@example.com' })
    await eventually('the push refilled the email', () => form.fields.email === 'theirs@example.com')
    expect(form.fields.name).toBe('Mine')
    expect(form.touched.value).toEqual(['name'])
    expect(form.conflicts.value).toEqual([{ name: 'name', theirs: 'Theirs', by: 'Mirela Popescu' }])
    expect(form.pushed.value).toEqual(['email'])

    engine.store.update('customers', id, { name: 'Mine' })
    await eventually('the server agreed with the edit', () => form.touched.value.length === 0)
    expect(form.conflicts.value).toEqual([])
    stop()
  })

  test('a conflict is settled with the other value or with one\'s own', async () => {
    const { engine, form, id, calledWith, stop } = await setup()
    Object.assign(form.fields, { name: 'Mine', country: 'AT' })
    engine.store.update('customers', id, { name: 'Theirs', country: 'FR' })
    await eventually('both are in conflict', () => form.conflicts.value.length === 2)
    form.take('name')
    expect([form.fields.name, form.touched.value]).toEqual(['Theirs', ['country']])
    form.keep('country')
    expect(form.conflicts.value).toEqual([])
    expect([form.fields.country, form.touched.value]).toEqual(['AT', ['country']])
    expect(await form.save()).toBe(true)
    expect(calledWith().map((frame) => frame.body)).toEqual([{ country: 'AT' }])
    stop()
  })

  test('reset answers the way back, but not into another record', async () => {
    const { engine, form, id, stop } = await setup()
    const name = form.fields.name ?? ''
    form.fields.name = 'Mine'
    const back = form.reset()
    expect([form.fields.name, form.dirty.value]).toEqual([name, false])
    back()
    expect([form.fields.name, form.touched.value]).toEqual(['Mine', ['name']])
    const late = form.reset()
    engine.store.update('customers', id, { name: 'Theirs' })
    await eventually('the push arrived', () => form.fields.name === 'Theirs')
    late()
    // Somebody has changed it since: the edit comes back as a question, not over it.
    expect([form.fields.name, form.touched.value, form.conflicts.value]).toEqual(['Mine', ['name'], [{ name: 'name', theirs: 'Theirs', by: 'Mirela Popescu' }]])
    stop()
  })

  test('discarding an open conflict and taking that back leaves it open', async () => {
    const { engine, form, id, stop } = await setup()
    form.fields.country = 'AT'
    engine.store.update('customers', id, { country: 'FR' })
    await eventually('the conflict', () => form.conflicts.value.length === 1)
    const open = form.conflicts.value
    const back = form.reset()
    expect([form.fields.country, form.dirty.value]).toEqual(['FR', false])
    back()
    expect([form.fields.country, form.conflicts.value]).toEqual(['AT', open])
    stop()
  })

  test('a conflict stays while the field says what it once said, and the two agree when it says what the server has', async () => {
    const { engine, form, id, stop } = await setup()
    const was = form.fields.name ?? ''
    form.fields.name = 'Mine'
    engine.store.update('customers', id, { name: 'Theirs' })
    await eventually('the conflict', () => form.conflicts.value.length === 1)
    form.fields.name = was
    expect([form.dirty.value, form.conflicts.value.map(({ theirs }) => theirs)]).toEqual([true, ['Theirs']])
    form.fields.name = 'Theirs'
    expect([form.dirty.value, form.conflicts.value]).toEqual([false, []])
    // They agreed: what is changed after that is not contested.
    engine.store.update('customers', id, { name: 'Later' })
    await eventually('the push', () => form.fields.name === 'Later')
    expect(form.conflicts.value).toEqual([])
    stop()
  })

  test('a conflict keeps the name of who made it when somebody else changes another field', async () => {
    let last = 'Mirela Popescu'
    const { engine, form, id, stop } = await setup(() => false, () => last)
    form.fields.name = 'Mine'
    engine.store.update('customers', id, { name: 'Theirs' })
    await eventually('the conflict', () => form.conflicts.value.length === 1)
    last = 'Jonas Behrendt'
    engine.store.update('customers', id, { email: 'jonas@example.com' })
    await eventually('the push', () => form.fields.email === 'jonas@example.com')
    expect(form.conflicts.value).toEqual([{ name: 'name', theirs: 'Theirs', by: 'Mirela Popescu' }])
    stop()
  })

  test('an answer about the last record changes nothing in the next one', async () => {
    let answer = (): void => undefined
    const other = ref('')
    const { engine, form, id, stop } = await setup((frame) => {
      if (frame.op !== 'call') return false
      answer = () => engine.store.update('customers', id, { name: 'Ada' })
      return true
    }, undefined, other)
    form.fields.name = 'Ada'
    const saved = form.save()
    await tick()
    answer()
    other.value = (engine.store.tables.customers[1] as Customer).id
    await eventually('the next record', () => form.item.value?.id === other.value)
    expect([form.saving.value, form.dirty.value]).toEqual([false, false])
    const name = form.fields.name
    // No answer came for the first: it is said to whoever asked, not in the form of the second.
    expect(await saved).toBe(false)
    expect([form.fields.name, form.dirty.value, form.saveError.value]).toEqual([name, false, undefined])
    stop()
  })

  test('the old text typed again while a save runs is an edit, also when the push is here before the answer', async () => {
    const { engine, form, id, stop } = await setup((frame) => {
      if (frame.op !== 'call') return false
      engine.store.update('customers', id, { name: 'Sent' })
      return true
    })
    const old = form.fields.name!
    form.fields.name = 'Sent'
    const saved = form.save()
    form.fields.name = old
    await eventually('the push is here', () => (form.item.value as Customer).name === 'Sent')
    expect([form.fields.name, form.touched.value]).toEqual([old, ['name']])
    expect(await saved).toBe(false)
    // No answer, but what stands there is their own: no question about a second person.
    expect([form.fields.name, form.changes.value, form.conflicts.value]).toEqual([old, [{ name: 'name', was: 'Sent' }], []])
    stop()
  })

  test('nothing of the last record stands under the name of the next one, or can be typed in', async () => {
    let hold = false
    const other = ref('')
    const { engine, form, stop } = await setup((frame) => hold && frame.op === 'subscribe', undefined, other)
    hold = true
    other.value = (engine.store.tables.customers[1] as Customer).id
    expect([form.item.value, form.loading.value, { ...form.fields }]).toEqual([undefined, true, {}])
    await tick()
    expect([form.item.value, form.loading.value]).toEqual([undefined, true])
    stop()
  })

  test('back to a record before the other one came: it stands there again', async () => {
    const other = ref('')
    const { engine, form, id, stop } = await setup(undefined, undefined, other)
    other.value = (engine.store.tables.customers[1] as Customer).id
    other.value = id
    await eventually('the first one is back', () => form.item.value?.id === id)
    expect(form.fields.name).toBe((engine.store.tables.customers[0] as Customer).name)
    stop()
  })

  test('who writes the other value by hand and leaves the field has agreed: what they write next raises no old question', async () => {
    const { engine, form, id, stop } = await setup()
    form.fields.name = 'Mine'
    engine.store.update('customers', id, { name: 'Theirs' })
    await eventually('it is asked about', () => form.conflicts.value.length === 1)
    form.fields.name = 'Theirs'
    form.fields.name = 'Theirs too'
    expect(form.conflicts.value).toHaveLength(1) // Typed past it: nobody has agreed to anything.
    form.fields.name = 'Theirs'
    form.settle('name')
    form.fields.name = 'Theirs too'
    expect([form.conflicts.value, form.touched.value]).toEqual([[], ['name']])
    stop()
  })

  test('a failure goes with the last edit it was about', async () => {
    const { form, stop } = await setup((frame) => frame.op === 'call')
    form.fields.name = 'Ada'
    expect(await form.save()).toBe(false)
    expect(form.saveError.value).toBeInstanceOf(NetworkError)
    form.take('name')
    await tick()
    expect([form.dirty.value, form.saveError.value]).toEqual([false, undefined])
    stop()
  })

  test('a second save while one runs is the same one', async () => {
    const { form, calledWith, stop } = await setup()
    form.fields.name = 'Ada'
    expect(await Promise.all([form.save(), form.save()])).toEqual([true, true])
    expect(calledWith()).toHaveLength(1)
    stop()
  })

  test('savedAt stands from a save on, except while something is changed', async () => {
    const { form, stop } = await setup()
    expect(form.savedAt.value).toBeUndefined()
    form.fields.name = 'Ada'
    const before = Date.now()
    expect(await form.save()).toBe(true)
    expect(form.savedAt.value).toBeGreaterThanOrEqual(before)
    form.fields.name = 'Bea'
    await tick()
    expect(form.savedAt.value).toBeUndefined()
    expect(form.changes.value).toEqual([{ name: 'name', was: 'Ada' }])
    // Typed and taken back: nothing has changed since that save.
    form.fields.name = 'Ada'
    await tick()
    expect(form.savedAt.value).toBeGreaterThanOrEqual(before)
    stop()
  })

  test('what the server keeps in other words is no conflict and nobody else\'s change', async () => {
    const seen: number[] = []
    let push = (): void => undefined
    const { engine, form, id, stop } = await setup((frame) => {
      if (frame.op !== 'call') return false
      push()
      return false
    })
    push = () => {
      engine.store.update('customers', id, { name: 'Ada trimmed' })
      seen.push(form.conflicts.value.length)
    }
    form.fields.name = ' Ada '
    expect(await form.save()).toBe(true)
    expect(seen).toEqual([0])
    expect(form.conflicts.value).toEqual([])
    stop()
  })

  test('a validation error lands in errors by field name, not in saveError', async () => {
    const { form, stop } = await setup()
    form.fields.name = ''
    expect(await form.save()).toBe(false)
    expect(form.errors).toEqual({ name: 'must not be empty' })
    expect(form.saveError.value).toBeUndefined()
    expect(form.touched.value).toEqual(['name'])
    form.reset()
    expect(form.errors).toEqual({})
    expect(form.touched.value).toEqual([])
    stop()
  })

  test('settle keeps a refused field error while it holds the refused value, clears it on another', async () => {
    const { form, stop } = await setup()
    form.fields.name = ''
    form.fields.email = 'not an address'
    expect(await form.save()).toBe(false)
    expect(Object.keys(form.errors).sort()).toEqual(['email', 'name'])
    form.settle('name')
    await tick()
    expect(Object.keys(form.errors).sort()).toEqual(['email', 'name'])
    form.fields.name = 'Ada'
    form.settle('name')
    await tick()
    expect(Object.keys(form.errors)).toEqual(['email'])
    form.settle('country')
    await tick()
    expect(Object.keys(form.errors)).toEqual(['email'])
    stop()
  })

  // settle waits while a pointer is down (D96). A press whose release never comes must not hold the
  // error: the pointer's cancel, a context menu (it takes the release) and the window's blur end it.
  for (const [ending, end] of [
    ['pointercancel', () => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 7 }))],
    ['contextmenu', () => window.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))],
    ['the window\'s blur', () => window.dispatchEvent(new FocusEvent('blur'))],
  ] as const) {
    test(`a press held when the field is left settles it once ${ending} ends the press`, async () => {
      const { form, stop } = await setup()
      form.fields.name = ''
      expect(await form.save()).toBe(false)
      form.fields.name = 'Ada'
      window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7 }))
      form.settle('name')
      await tick()
      expect(Object.keys(form.errors)).toEqual(['name'])
      end()
      await tick()
      expect(form.errors).toEqual({})
      // The press is over for good: the next leave settles at once.
      form.fields.name = ''
      expect(await form.save()).toBe(false)
      form.fields.name = 'Bea'
      form.settle('name')
      await tick()
      expect(form.errors).toEqual({})
      stop()
    })
  }

  test('an element\'s blur is not the window\'s: the press still holds settle', async () => {
    const { form, stop } = await setup()
    form.fields.name = ''
    expect(await form.save()).toBe(false)
    form.fields.name = 'Ada'
    const field = document.createElement('input')
    document.body.append(field)
    field.focus()
    window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7 }))
    field.blur()
    form.settle('name')
    await tick()
    expect(Object.keys(form.errors)).toEqual(['name'])
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }))
    await tick()
    expect(form.errors).toEqual({})
    stop()
  })

  test('the form adds no listener to the window: the one of the Fields is enough', async () => {
    const add = jest.spyOn(window, 'addEventListener')
    try {
      const { stop } = await setup()
      expect(add.mock.calls.map(([type]) => type)).toEqual([])
      stop()
    } finally {
      add.mockRestore()
    }
  })

  test('a refusal is not said at a field that was put right while the save ran, but for the form', async () => {
    const { form, stop } = await setup()
    form.fields.name = ''
    const saved = form.save()
    form.fields.name = 'typed while saving'
    expect(await saved).toBe(false)
    expect([form.errors, form.saveError.value?.message]).toEqual([{}, 'the request is not valid'])
    stop()
  })

  test('a refused field the save did not send keeps its error until its value changes', async () => {
    const { form, stop } = await setup((frame) => {
      if (frame.op === 'call') frame.body = { ...(frame.body as object), email: 'not an address' }
      return false
    })
    form.fields.name = 'Ada'
    expect(await form.save()).toBe(false)
    expect(form.errors).toEqual({ email: 'must be an email address' })
    form.settle('email')
    await tick()
    expect(Object.keys(form.errors)).toEqual(['email'])
    form.fields.email = 'ada@example.com'
    form.settle('email')
    await tick()
    expect(form.errors).toEqual({})
    stop()
  })

  test('a push that changes an untouched refused field clears its error', async () => {
    const { engine, form, id, stop } = await setup((frame) => {
      if (frame.op === 'call') frame.body = { ...(frame.body as object), email: 'not an address' }
      return false
    })
    form.fields.name = 'Ada'
    expect(await form.save()).toBe(false)
    expect(Object.keys(form.errors)).toEqual(['email'])
    engine.store.update('customers', id, { email: 'pushed@example.com' })
    await eventually('the push refilled the email', () => form.fields.email === 'pushed@example.com')
    await tick()
    expect(form.errors).toEqual({})
    expect(form.fields.name).toBe('Ada')
    stop()
  })

  test('a push during the save leaves no error on the untouched field it changed', async () => {
    let push = (): void => undefined
    const { engine, form, id, stop } = await setup((frame) => {
      if (frame.op !== 'call') return false
      frame.body = { ...(frame.body as object), email: 'not an address' }
      push()
      return false
    })
    push = () => engine.store.update('customers', id, { email: 'pushed@example.com' })
    form.fields.name = 'Ada'
    expect(await form.save()).toBe(false)
    expect(form.fields.email).toBe('pushed@example.com')
    expect(form.errors).toEqual({})
    stop()
  })

  test('a save after a NetworkError sends the same Idempotency-Key, the next patch a new one', async () => {
    let lost = false
    const { form, calledWith, stop } = await setup((frame) => {
      if (frame.op !== 'call' || lost) return false
      lost = true
      return true
    })
    form.fields.country = 'FR'
    expect(await form.save()).toBe(false)
    expect(form.saveError.value).toBeInstanceOf(NetworkError)
    expect(await form.save()).toBe(true)
    form.fields.country = 'AT'
    expect(await form.save()).toBe(true)
    const keys = calledWith().map((frame) => frame.idempotencyKey)
    expect(keys).toHaveLength(3)
    expect(keys[1]).toBe(keys[0])
    expect(keys[2]).not.toBe(keys[0])
    stop()
  })

  test('the same patch over what somebody else has written since is another call: its old answer would change nothing', async () => {
    let lost = false
    const { engine, form, id, calledWith, stop } = await setup((frame) => {
      if (frame.op !== 'call' || lost) return false
      lost = true
      return true
    })
    form.fields.country = 'FR'
    expect(await form.save()).toBe(false)
    engine.store.update('customers', id, { country: 'IT' })
    await eventually('somebody else has another one', () => form.conflicts.value.length === 1)
    form.keep('country')
    expect(await form.save()).toBe(true)
    const keys = calledWith().map((frame) => frame.idempotencyKey)
    expect(keys[1]).not.toBe(keys[0])
    stop()
  })
})
