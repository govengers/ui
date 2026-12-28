// The ApiKeyManager's rules without the view: the row shape, its state, the expiry choices.
import { watch, type ComputedRef } from 'vue'
import type { LiveConnection } from '@/api/runtime'
import { useLiveStatus } from '@/api/vue'

/** An API key as its owner sees it: never the secret, only the non-secret prefix. */
export interface ApiKeyRow {
  id: string
  name: string
  /** The non-secret start of the key ("demo_01JX..."), to recognise it. */
  prefix: string
  /** Permissions in text form, "tasks:write". */
  scopes: readonly string[]
  expiresAt: string | null
  lastUsedAt: string | null
  createdAt: string
}

/** A scope the user may grant; `value` is the permission text ("tasks:read"). */
export interface ApiKeyScope {
  value: string
  label: string
  description?: string | undefined
}

/** What the create call takes. */
export interface NewApiKey {
  name: string
  scopes: string[]
  expiresAt: string | null
}

/** What it answers: the secret, and the row as the server made it, which may have a shorter life or fewer rights than asked for. */
export type CreatedApiKey = { secret: string } & Partial<Pick<ApiKeyRow, 'id' | 'scopes' | 'expiresAt'>>

export type ApiKeyState = 'active' | 'expiring' | 'expired'

const day = 86_400_000

/** Expired once its time passed, expiring within 7 days, else active; no expiry is active. */
export function keyState(key: Pick<ApiKeyRow, 'expiresAt'>, now: number): ApiKeyState {
  if (key.expiresAt === null) return 'active'
  const left = Date.parse(key.expiresAt) - now
  if (left <= 0) return 'expired'
  return left <= 7 * day ? 'expiring' : 'active'
}

/** The expiry a choice of days means: null for never (0), else the end of that day span from now. */
export function expiresAtFor(days: number, now: number): string | null {
  return days === 0 ? null : new Date(now + days * day).toISOString()
}

/** The choice nearest to the life the old key had, to make another like it; never only for one that never ended. */
export function daysLike(key: Pick<ApiKeyRow, 'createdAt' | 'expiresAt'>, choices: readonly number[]): number | undefined {
  if (key.expiresAt === null) return choices.find((days) => days === 0)
  const span = (Date.parse(key.expiresAt) - Date.parse(key.createdAt)) / day
  return choices.filter((days) => days > 0).sort((one, other) => Math.abs(one - span) - Math.abs(other - span))[0]
}

/** What needs somebody first: expiring keys, the next to end on top; then the living, newest first; then the expired. */
export function inOrder<Key extends Pick<ApiKeyRow, 'createdAt' | 'expiresAt'>>(keys: readonly Key[], now: number): Key[] {
  const rank = { expiring: 0, active: 1, expired: 2 }
  return [...keys].sort((left, right) => {
    const [one, other] = [keyState(left, now), keyState(right, now)]
    if (one !== other) return rank[one] - rank[other]
    return one === 'expiring' ? Date.parse(left.expiresAt!) - Date.parse(right.expiresAt!) : Date.parse(right.createdAt) - Date.parse(left.createdAt)
  })
}

/**
 * Runs `forget` when the connection a secret was created on stops serving: another pair (logout,
 * switch, impersonation) or its end (a 4401 while /auth/me is unreadable keeps the ended pair).
 */
export function forgetWhenGone(connection: ComputedRef<LiveConnection>, forget: () => void): void {
  const status = useLiveStatus(connection)
  watch(connection, forget)
  watch(status, (now) => { if (now === 'ended') forget() })
}

/** The key in words where its name is not enough: two may have one name, after a replacement for example. */
export function nameOf(key: Pick<ApiKeyRow, 'id' | 'name' | 'prefix'>, all: readonly Pick<ApiKeyRow, 'id' | 'name'>[]): string {
  return all.some(({ id, name }) => id !== key.id && name === key.name) ? `${key.name}, ${key.prefix}…` : key.name
}
