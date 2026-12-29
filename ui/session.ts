// session: the one place for login, logout, the current identity and the livewire pair against
// govengers/auth (D56). Every identity change ends the pair before the request that changes the
// cookie and builds the next pair from what GET /auth/me answers afterwards (livewire D66).
import { shallowRef, type ShallowRef } from 'vue'
import type { LivePair } from '@/api/runtime'

/** The public identity govengers/auth answers (auth.IdentityResponse), the impersonation end included. */
export interface SessionIdentity {
  provider: string
  subject: string
  userId?: string | undefined
  username?: string | undefined
  name?: string | undefined
  email?: string | undefined
  picture?: string | undefined
  active: boolean
  roles: string[]
  /** Text form, "tasks:write". */
  permissions?: string[] | undefined
  /** Set while an admin acts as this identity. */
  impersonator?: SessionIdentity | undefined
  /** RFC 3339 UTC; govengers/auth's /auth/me answers it while impersonating (auth D70), and the banner counts down. */
  impersonationEndsAt?: string | undefined
}

/** A login that leaves the page: OIDC (`/auth/oidc/<name>`) or GitHub (`/auth/github`). */
export interface RedirectProvider {
  /** The identity's `provider` after this login: the OIDC provider's `Name` ("company" for /auth/oidc/company), "github" for GitHub. */
  name: string
  label: string
  /** The provider's PathPrefix; login is GET `<prefix>/login?return_to=`, logout GET `<prefix>/logout`. */
  prefix: string
}

/** A user the development login offers (GET /auth/dev/users answers `{ users: DevUser[] }`). */
export interface DevUser {
  id: string
  name: string
  /** A hint such as "admin" or "no projects". */
  description?: string | undefined
}

/** The second step a password login owes: a TOTP code, or enrolling TOTP first (TOTP required, none set up). */
export type LoginChallenge = 'totp' | 'totp_setup'

export interface PasswordCredentials {
  /** User name or email, whichever the auth provider accepts. */
  identifier: string
  password: string
  /** The second step: a TOTP code, or a backup code when `backupCode` is true. */
  code?: string | undefined
  backupCode?: boolean | undefined
}

export interface SessionPaths {
  me: string
  password: string
  impersonation: string
  dev: string
}

export interface SessionOptions {
  /** Builds the pair of one identity key ("" for nobody); pass `onUnauthorized` to the client and the connection. */
  createPair: (identity: string, onUnauthorized: () => void) => LivePair
  providers?: readonly RedirectProvider[] | undefined
  paths?: Partial<SessionPaths> | undefined
  /** Runs when a signed-in identity ended without the app asking (401, 4401, another tab): route to the login page. */
  onSignedOut?: (() => void) | undefined
  fetch?: typeof fetch | undefined
  /** How long one call may take, in ms, read to its end; by default 10 s to say who is signed in, 30 s for a change. Then it counts as unanswered. */
  patience?: number | undefined
  /** Full-page navigation for redirect logouts; `location.assign` by default. */
  navigate?: ((href: string) => void) | undefined
}

/** A refusal of an auth route: its status and govengers/auth's closed `code` ("invalid_credentials"). */
export class AuthError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'AuthError'
    this.status = status
    this.code = code
  }
}

export interface Session {
  /** The pair livePlugin follows; replaced on every identity change. */
  pair: ShallowRef<LivePair>
  /** Who the session acts as; null for nobody. */
  identity: ShallowRef<SessionIdentity | null>
  /** Builds the pair of whoever GET /auth/me answers: at start and after a callback login. */
  resume(): Promise<void>
  /** Re-reads GET /auth/me: takes the fresh identity, replaces the pair only when its key changed (on tab or window focus and while impersonating by itself). */
  check(): Promise<void>
  /** Password login, then the TOTP step; answers auth's `challenge` when a second step is owed. */
  login(credentials: PasswordCredentials): Promise<{ challenge?: LoginChallenge }>
  logout(): Promise<void>
  /** The development users; [] when the server has no dev login (404). */
  devUsers(): Promise<DevUser[]>
  devLogin(id: string): Promise<void>
  impersonate(subject: string): Promise<void>
  stopImpersonating(): Promise<void>
  /** The href of a redirect provider's login that comes back to `redirect` (sanitised). */
  loginHref(provider: RedirectProvider, redirect?: unknown): string
}

/** govengers/auth's provider name of a dev login (auth.ProviderDev). */
const devProvider = 'dev_login'
const impersonationPoll = 60_000
const retryFirst = 1_000
const retryLast = 30_000
/** So long GET /auth/me may take, in ms: after it nobody knows, and it is asked again. */
const readWithin = 10_000
/** A login or another change waits longer: a server that checks a password takes its time. After it whoever the session is now is read. */
const changeWithin = 30_000

const defaultPaths: SessionPaths = { me: '/auth/me', password: '/auth/password', impersonation: '/auth/impersonation', dev: '/auth/dev' }

/** The pair key of an identity: an impersonation is another key than the same user signed in. */
export function identityKey(identity: SessionIdentity | null): string {
  if (identity === null) return ''
  const own = `${identity.provider}:${identity.subject}`
  return identity.impersonator ? `${identityKey(identity.impersonator)}>${own}` : own
}

/** Whether this identity has a role. Nobody has none, and neither has one whose roles the server does not say; while somebody is impersonated it is their roles that count. */
export const hasRole = (identity: SessionIdentity | null, role: string): boolean => (identity?.roles as string[] | undefined)?.includes(role) === true

/**
 * A same-origin path to go to after a login, else `fallback`: starts with one "/", no "//" or
 * "/\" (protocol-relative), no backslash or control characters, at most 2048 characters, the
 * same rule govengers/auth applies to `return_to`.
 */
export function safeRedirect(raw: unknown, fallback = '/'): string {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/')) return fallback
  if (value[1] === '/' || value.includes('\\') || /[\u0000-\u001f\u007f]/.test(value)) return fallback
  const base = 'https://same.invalid'
  const parsed = new URL(value, base)
  return parsed.origin === base ? value : fallback
}

export function createSession(options: SessionOptions): Session {
  const paths = { ...defaultPaths, ...options.paths }
  const send = (path: string, init?: RequestInit): Promise<Response> => (options.fetch ?? fetch)(path, { credentials: 'same-origin', ...init })
  const navigate = options.navigate ?? ((href: string) => window.location.assign(href))

  const identity = shallowRef<SessionIdentity | null>(null)
  const pair = shallowRef<LivePair>(build(''))
  // Identity changes run one after the other, so no pair is live while a cookie changes.
  let transitions: Promise<unknown> = Promise.resolve()
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let retryDelay = 0
  /** Nobody could be read after the last change: the pair is ended, and the next answer makes a new one. */
  let unserved = false
  let pollTimer: ReturnType<typeof setInterval> | undefined
  // A redirect logout is leaving the page: nothing may serve an identity again before it unloads.
  let leaving = false
  /** Changes that were asked for and have not begun. Each reads who it is afterwards, so nobody looks before them. */
  let changes = 0
  /** The look at the session that is under way: a change does not wait for its answer. */
  let look: AbortController | undefined
  /** The next look, until it begins: whoever asks meanwhile gets this one, `forced` as soon as one of them is. */
  let next: Promise<void> | undefined
  let forced = false

  function build(key: string): LivePair {
    const built: LivePair = options.createPair(key, () => {
      // Nobody cannot be signed out: resuming the anonymous pair would only build it again.
      if (pair.value !== built || key === '') return
      void follow(true).catch(() => undefined)
    })
    return built
  }

  /** Changes wait for each other, and the application for the first read: one whose answer never comes, or never ends, would hold them all up. */
  async function patiently<Result>(within: number, ask: (signal: AbortSignal) => Promise<Result>, patience = new AbortController()): Promise<Result> {
    const timer = setTimeout(() => patience.abort(new DOMException('the server did not answer in time', 'TimeoutError')), options.patience ?? within)
    // Also when `fetch` does not listen to its signal, or the answer has begun and never ends.
    const over = new Promise<never>((_, reject) => patience.signal.addEventListener('abort', () => reject(patience.signal.reason as Error)))
    try {
      return await Promise.race([ask(patience.signal), over])
    } finally {
      clearTimeout(timer)
    }
  }

  const read = (patience?: AbortController): Promise<SessionIdentity | null> => patiently(readWithin, async (signal) => {
    const response = await send(paths.me, { signal })
    if (response.status === 401 || response.status === 403) return null
    if (!response.ok) throw new AuthError(response.status, 'internal', `GET ${paths.me} answered ${response.status}`)
    return await response.json() as SessionIdentity
  }, patience)

  /** Serves `current`: its identity, its pair, and the poll while it is an impersonation. */
  function adopt(current: SessionIdentity | null): void {
    if (leaving) return
    identity.value = current
    pair.value = build(identityKey(current))
    clearInterval(pollTimer)
    pollTimer = undefined
    // auth ends an impersonation in place (MaximumDuration) without a 401 or 4401: look again now and then.
    if (current?.impersonator !== undefined) pollTimer = setInterval(() => { void follow(false).catch(() => undefined) }, impersonationPoll)
  }

  /** Whoever GET /auth/me answers. Without an answer it asks again with backoff: 1 s, doubling to 30 s. */
  async function readOrRetry(patience?: AbortController): Promise<SessionIdentity | null> {
    clearTimeout(retryTimer)
    try {
      const current = await read(patience)
      retryDelay = 0
      return current
    } catch (error) {
      // Called off by a change, which reads for itself.
      if (changes > 0) throw error
      retryDelay = Math.min(retryDelay === 0 ? retryFirst : retryDelay * 2, retryLast)
      if (!leaving) retryTimer = setTimeout(() => { void follow(false).catch(() => undefined) }, retryDelay)
      throw error
    }
  }

  /** Ends the pair and serves whoever it is now; without an answer the pair stays ended. */
  async function resumeNow(patience?: AbortController): Promise<void> {
    pair.value.end()
    unserved = true
    const current = await readOrRetry(patience)
    unserved = false
    adopt(current)
  }

  /** The application is told that nobody is signed in where someone was, unless it has asked for that itself. */
  function tell(before: SessionIdentity | null): void {
    if (!leaving && before !== null && identity.value === null) options.onSignedOut?.()
  }

  /** Ends the pair, runs the change, then serves whoever the session is afterwards, also when the change failed. `out`: it is the sign-out. */
  function serial<Result>(change: (signal: AbortSignal) => Promise<Result>, out = false): Promise<Result> {
    // The app asks for a change after a redirect logout: the page did not unload (cancelled navigation).
    leaving = false
    changes += 1
    look?.abort(new DOMException('a change of the session was asked for', 'AbortError'))
    const run = transitions.then(async () => {
      changes -= 1
      const before = identity.value
      pair.value.end()
      let result: Result
      try {
        result = await patiently(changeWithin, change)
      } catch (error) {
        // The change's own refusal is the answer, also when the read after it fails too.
        await resumeNow().catch(() => undefined)
        if (!out) tell(before)
        throw error
      }
      await resumeNow()
      if (!out) tell(before)
      return result
    })
    transitions = run.catch(() => undefined)
    return run
  }

  /**
   * A change the app did not make: a 401 or 4401 (force), another tab, an ended impersonation, a
   * retry. Without force it reads first and keeps the pair when the identity is the same.
   * A change that is asked for meanwhile takes its place.
   */
  function follow(force: boolean): Promise<void> {
    forced ||= force
    if (next) return next
    const run = transitions.then(async () => {
      const anew = forced || unserved
      next = undefined
      forced = false
      if (leaving || changes > 0) return
      const before = identity.value
      const mine = look = new AbortController()
      try {
        if (anew) {
          await resumeNow(mine)
        } else {
          // The pair serves on while nobody answers.
          const current = await readOrRetry(mine)
          if (leaving) return
          // The same identity keeps its pair; its roles, name or impersonation end may have changed.
          if (identityKey(current) === identityKey(before)) {
            identity.value = current
            return
          }
          pair.value.end()
          adopt(current)
        }
      } catch (error) {
        if (changes === 0) throw error
      } finally {
        look = undefined
      }
      tell(before)
    })
    next = run
    transitions = run.catch(() => undefined)
    return run
  }

  // Back to a tab or window: another one may have signed in, out, or as someone else meanwhile.
  // Two windows side by side are both visible, so moving between them only fires focus.
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void follow(false).catch(() => undefined)
    })
    window.addEventListener('focus', () => { void follow(false).catch(() => undefined) })
    // Back after a redirect logout restores the page from the back/forward cache: it lives on.
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return
      leaving = false
      void follow(true).catch(() => undefined)
    })
  }

  async function expect(response: Response): Promise<Response> {
    if (response.ok) return response
    const body = await response.json().catch(() => ({})) as { code?: unknown; message?: unknown }
    const code = typeof body.code === 'string' ? body.code : 'internal'
    throw new AuthError(response.status, code, typeof body.message === 'string' ? body.message : code)
  }

  const json = (method: string, signal: AbortSignal, body?: unknown): RequestInit => ({
    method, signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
  })

  return {
    pair,
    identity,
    resume: () => serial(() => Promise.resolve()),
    check: () => follow(false),
    login: (credentials) => serial(async (signal): Promise<{ challenge?: LoginChallenge }> => {
      if (credentials.code !== undefined) {
        await expect(await send(`${paths.password}/totp/verify`, json('POST', signal, { code: credentials.code, backupCode: credentials.backupCode === true })))
        return {}
      }
      const response = await expect(await send(`${paths.password}/login`, json('POST', signal, { identifier: credentials.identifier, password: credentials.password })))
      if (response.status !== 202) return {}
      const { challenge } = await response.json() as { challenge?: unknown }
      if (challenge === 'totp' || challenge === 'totp_setup') return { challenge }
      throw new AuthError(202, 'internal', `unknown login challenge ${String(challenge)}`)
    }),
    logout: () => {
      // While impersonating, the session belongs to the impersonator: log out where they signed in.
      const owner = identity.value?.impersonator ?? identity.value
      const redirect = options.providers?.find((provider) => provider.name === owner?.provider)
      if (redirect !== undefined) {
        // The provider's logout ends the session and leaves for the identity provider; the page unloads.
        leaving = true
        clearInterval(pollTimer)
        clearTimeout(retryTimer)
        pair.value.end()
        identity.value = null
        navigate(`${redirect.prefix}/logout`)
        return Promise.resolve()
      }
      return serial(async (signal) => {
        // A dev login logs out at its own provider; the password route ends any session, so it covers the rest.
        // Whose session it is counts now: a change that was asked for before this one is through.
        const provider = (identity.value?.impersonator ?? identity.value)?.provider
        await expect(await send(provider === devProvider ? `${paths.dev}/logout` : `${paths.password}/logout`, { method: 'POST', signal }))
      }, true)
    },
    devUsers: () => patiently(readWithin, async (signal) => {
      const response = await send(`${paths.dev}/users`, { signal })
      if (response.status === 404) return []
      const body = await (await expect(response)).json() as { users?: unknown }
      if (!Array.isArray(body.users)) throw new AuthError(response.status, 'internal', `GET ${paths.dev}/users answered no users list`)
      return body.users as DevUser[]
    }),
    devLogin: (id) => serial(async (signal) => { await expect(await send(`${paths.dev}/login`, json('POST', signal, { id }))) }),
    impersonate: (subject) => serial(async (signal) => { await expect(await send(paths.impersonation, json('POST', signal, { subject }))) }),
    stopImpersonating: () => serial(async (signal) => { await expect(await send(paths.impersonation, { method: 'DELETE', signal })) }),
    loginHref: (provider, redirect) => `${provider.prefix}/login?return_to=${encodeURIComponent(safeRedirect(redirect))}`,
  }
}
