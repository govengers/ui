import { describe, expect, test } from 'bun:test'
import { computed, effectScope, nextTick, shallowRef } from 'vue'
import type { LiveConnection, LiveStatus } from '@/api/runtime'
import { attempts, daysLike, expiresAtFor, forgetWhenGone, inOrder, keyState } from './apiKeys'

/** The status half of a LiveConnection: `onStatus` calls with the status now and on every change. */
function fakeConnection(): { connection: LiveConnection; end(): void } {
  let status: LiveStatus = 'open'
  const listeners = new Set<(status: LiveStatus) => void>()
  const connection = {
    get status() { return status },
    onStatus: (listener: (status: LiveStatus) => void) => { listeners.add(listener); listener(status); return () => listeners.delete(listener) },
  } as unknown as LiveConnection
  return { connection, end: () => { status = 'ended'; for (const listener of listeners) listener(status) } }
}

const now = Date.parse('2026-11-16T12:00:00Z')
const inDays = (days: number): string => new Date(now + days * 86_400_000).toISOString()

describe('apiKeys', () => {
  test.each([
    [null, 'active'],
    [inDays(30), 'active'],
    [inDays(7), 'expiring'],
    [inDays(0.5), 'expiring'],
    [inDays(0), 'expired'],
    [inDays(-1), 'expired'],
  ])('keyState(%p) is %p', (expiresAt, state) => {
    expect(keyState({ expiresAt }, now)).toBe(state as ReturnType<typeof keyState>)
  })

  test('expiresAtFor', () => {
    expect(expiresAtFor(0, now)).toBeNull()
    expect(expiresAtFor(30, now)).toBe('2026-12-16T12:00:00.000Z')
  })

  test.each([
    [30, 30],
    [87, 90],
    [400, 365],
    [null, 0],
  ])('daysLike: a life of %p days gets the choice %p', (span, choice) => {
    expect(daysLike({ createdAt: inDays(0), expiresAt: span === null ? null : inDays(span) }, [90, 30, 365, 0])).toBe(choice)
  })

  test('inOrder: expiring first, the next to end on top; the living newest first; the expired last; the input stays', () => {
    const key = (id: string, createdAt: string, expiresAt: string | null) => ({ id, createdAt, expiresAt })
    const keys = [key('dead', inDays(-1), inDays(-1)), key('old', inDays(-90), null), key('soon', inDays(-9), inDays(5)), key('new', inDays(-2), inDays(30)), key('sooner', inDays(-99), inDays(1))]
    expect(inOrder(keys, now).map((each) => each.id)).toEqual(['sooner', 'soon', 'new', 'old', 'dead'])
    expect(keys[0]?.id).toBe('dead')
  })

  test('attempts: a create answering after forget is stale', () => {
    const tries = attempts()
    const early = tries.begin()
    expect(early()).toBe(true)
    tries.forget() // the dialog closed or the identity changed while the create ran
    expect(early()).toBe(false)
    expect(tries.begin()()).toBe(true)
  })

  test('forgetWhenGone: another connection and the end of the current one forget', async () => {
    const first = fakeConnection()
    const current = shallowRef(first.connection)
    let forgotten = 0
    const scope = effectScope()
    scope.run(() => forgetWhenGone(computed(() => current.value), () => { forgotten += 1 }))
    await nextTick()
    expect(forgotten).toBe(0)
    first.end() // a 4401 while /auth/me cannot be read: the ended pair stays the pair
    await nextTick()
    expect(forgotten).toBe(1)
    current.value = fakeConnection().connection // the next identity's pair
    await nextTick()
    expect(forgotten).toBe(2)
    scope.stop()
  })
})
