import { describe, expect, jest, test } from 'bun:test'
import type { LivePair } from '@/api/runtime'
import { AuthError, createSession, hasRole, identityKey, safeRedirect, type SessionIdentity, type SessionOptions } from './session'

const ada: SessionIdentity = { provider: 'password', subject: 'u-1', username: 'ada', active: true, roles: ['admin'] }
const bob: SessionIdentity = { provider: 'password', subject: 'u-2', username: 'bob', active: true, roles: [] }

type Route = (init: RequestInit | undefined) => Response | Promise<Response>

/** A fake auth server: answers per "METHOD path", logs every request and every pair event in order. */
function fixture(routes: Record<string, Route>, extra: Partial<SessionOptions> = {}) {
  const log: string[] = []
  const pairs: { key: string; ended: boolean; unauthorized: () => void }[] = []
  let me: SessionIdentity | null = null
  let meStatus = 200
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`
    log.push(key)
    if (key === 'GET /auth/me' && meStatus !== 200) return reply(meStatus, { code: 'internal' })
    if (key === 'GET /auth/me') return me === null ? reply(401, { code: 'unauthenticated' }) : reply(200, me)
    const route = routes[key]
    return route === undefined ? reply(404, { code: 'not_found' }) : route(init)
  }) as typeof globalThis.fetch
  const session = createSession({
    fetch,
    createPair: (key, unauthorized) => {
      const record = { key, ended: false, unauthorized }
      pairs.push(record)
      log.push(`pair ${key || '-'}`)
      return { identity: key, end: () => { if (!record.ended) log.push(`end ${key || '-'}`); record.ended = true } } as unknown as LivePair
    },
    ...extra,
  })
  return {
    session, log, pairs,
    signIn: (identity: SessionIdentity | null) => { me = identity },
    /** Makes GET /auth/me answer `status` (200: the signed-in identity again). */
    meAnswers: (status: number) => { meStatus = status },
  }
}

function reply(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** What the session does by itself after a timer: nobody calls it here, or the test would do its work. */
async function quiet(): Promise<void> {
  for (let round = 0; round < 20; round++) await Promise.resolve()
}

describe('session', () => {
  test('resume serves whoever /auth/me answers', async () => {
    const { session, signIn, log } = fixture({})
    await session.resume()
    expect(session.identity.value).toBeNull()
    signIn(ada)
    await session.resume()
    expect(session.identity.value?.username).toBe('ada')
    expect(session.pair.value.identity).toBe('password:u-1')
    expect(log).toEqual(['pair -', 'end -', 'GET /auth/me', 'pair -', 'end -', 'GET /auth/me', 'pair password:u-1'])
  })

  test('login ends the pair before the request that sets the cookie', async () => {
    const box = fixture({ 'POST /auth/password/login': () => { box.signIn(ada); return reply(200, ada) } })
    expect(await box.session.login({ identifier: 'ada', password: 'secret' })).toEqual({})
    expect(box.log).toEqual(['pair -', 'end -', 'POST /auth/password/login', 'GET /auth/me', 'pair password:u-1'])
  })

  test('a TOTP challenge asks for the code, the code finishes the login', async () => {
    let sent: unknown
    const box = fixture({
      'POST /auth/password/login': () => reply(202, { challenge: 'totp' }),
      'POST /auth/password/totp/verify': (init) => { sent = JSON.parse(String(init?.body)); box.signIn(ada); return reply(200, ada) },
    })
    expect(await box.session.login({ identifier: 'ada', password: 'secret' })).toEqual({ challenge: 'totp' })
    expect(box.session.identity.value).toBeNull()
    await box.session.login({ identifier: 'ada', password: 'secret', code: 'ab12-cd34', backupCode: true })
    expect(sent).toEqual({ code: 'ab12-cd34', backupCode: true })
    expect(box.session.identity.value?.subject).toBe('u-1')
  })

  test('a required TOTP setup answers its challenge, an unknown one is refused', async () => {
    const { session } = fixture({ 'POST /auth/password/login': () => reply(202, { challenge: 'totp_setup' }) })
    expect(await session.login({ identifier: 'ada', password: 'secret' })).toEqual({ challenge: 'totp_setup' })
    const unknown = fixture({ 'POST /auth/password/login': () => reply(202, { challenge: 'webauthn' }) })
    await expect(unknown.session.login({ identifier: 'ada', password: 'secret' })).rejects.toMatchObject({ code: 'internal' })
  })

  test('a refused login throws the closed code and still serves nobody', async () => {
    const { session, pairs } = fixture({ 'POST /auth/password/login': () => reply(401, { code: 'invalid_credentials', message: 'authentication required' }) })
    const failure = await session.login({ identifier: 'ada', password: 'wrong' }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(AuthError)
    expect(failure).toMatchObject({ status: 401, code: 'invalid_credentials' })
    expect(pairs.map((pair) => pair.ended)).toEqual([true, false])
  })

  test('changes run one after the other', async () => {
    let release = (): void => undefined
    const box = fixture({
      'POST /auth/password/login': () => new Promise((resolve) => { release = () => { box.signIn(ada); resolve(reply(200, ada)) } }),
      'POST /auth/password/logout': () => { box.signIn(null); return reply(204) },
    })
    const first = box.session.login({ identifier: 'ada', password: 'secret' })
    const second = box.session.logout()
    await Promise.resolve()
    release()
    await Promise.all([first, second])
    expect(box.log.slice(1)).toEqual(['end -', 'POST /auth/password/login', 'GET /auth/me', 'pair password:u-1', 'end password:u-1', 'POST /auth/password/logout', 'GET /auth/me', 'pair -'])
  })

  test('a redirect provider logs out by leaving the page', async () => {
    const left: string[] = []
    const box = fixture({}, { providers: [{ name: 'company', label: 'Company SSO', prefix: '/auth/oidc/company' }], navigate: (href) => left.push(href) })
    box.signIn({ ...ada, provider: 'company' })
    await box.session.resume()
    await box.session.logout()
    expect(left).toEqual(['/auth/oidc/company/logout'])
    expect(box.session.identity.value).toBeNull()
    expect(box.pairs.at(-1)?.ended).toBe(true)
  })

  test('logout while impersonating follows the provider that made the session', async () => {
    const left: string[] = []
    const providers = [{ name: 'company', label: 'Company SSO', prefix: '/auth/oidc/company' }]
    const box = fixture({ 'POST /auth/password/logout': () => { box.signIn(null); return reply(204) } }, { providers, navigate: (href) => left.push(href) })
    box.signIn({ ...bob, provider: 'company', impersonator: ada }) // a password admin acting as an SSO user
    await box.session.resume()
    await box.session.logout()
    expect(left).toEqual([])
    expect(box.log).toContain('POST /auth/password/logout')

    const sso = fixture({}, { providers, navigate: (href) => left.push(href) })
    sso.signIn({ ...bob, impersonator: { ...ada, provider: 'company' } }) // an SSO admin acting as a password user
    await sso.session.resume()
    await sso.session.logout()
    expect(left).toEqual(['/auth/oidc/company/logout'])
  })

  test('dev login lists users from auth\'s envelope, logs one in and out; no dev login answers no users', async () => {
    const dev = { ...bob, provider: 'dev_login' }
    const box = fixture({
      'GET /auth/dev/users': () => reply(200, { users: [{ id: 'u-2', name: 'Bob', description: 'member' }] }),
      'POST /auth/dev/login': (init) => { expect(JSON.parse(String(init?.body))).toEqual({ id: 'u-2' }); box.signIn(dev); return reply(200, dev) },
      'POST /auth/dev/logout': () => { box.signIn(null); return reply(204) },
    })
    expect(await box.session.devUsers()).toEqual([{ id: 'u-2', name: 'Bob', description: 'member' }])
    await box.session.devLogin('u-2')
    expect(box.session.identity.value?.username).toBe('bob')
    await box.session.logout() // no password provider mounted: its logout would answer 404
    expect(box.log).toContain('POST /auth/dev/logout')
    expect(box.session.identity.value).toBeNull()
    expect(await fixture({}).session.devUsers()).toEqual([])
  })

  test('a dev users body without a users list is refused, not shown as empty', async () => {
    const { session } = fixture({ 'GET /auth/dev/users': () => reply(200, [{ id: 'u-2', name: 'Bob' }]) })
    await expect(session.devUsers()).rejects.toMatchObject({ code: 'internal' })
  })

  test('impersonation is an identity change with its own pair key', async () => {
    const box = fixture({
      'POST /auth/impersonation': () => { box.signIn({ ...bob, impersonator: ada }); return reply(200, {}) },
      'DELETE /auth/impersonation': () => { box.signIn(ada); return reply(200, ada) },
    })
    box.signIn(ada)
    await box.session.resume()
    await box.session.impersonate('u-2')
    expect(box.session.pair.value.identity).toBe('password:u-1>password:u-2')
    await box.session.stopImpersonating()
    expect(box.session.pair.value.identity).toBe('password:u-1')
  })

  test('a 401 or 4401 of the current pair resumes and reports the sign-out once', async () => {
    let signedOut = 0
    const box = fixture({}, { onSignedOut: () => { signedOut += 1 } })
    box.signIn(ada)
    await box.session.resume()
    const stale = box.pairs[0]!
    box.signIn(null)
    stale.unauthorized() // an earlier pair: ignored
    box.pairs.at(-1)!.unauthorized()
    await box.session.resume()
    expect(signedOut).toBe(1)
    expect(box.session.identity.value).toBeNull()
  })

  test('an anonymous pair\'s 401 or 4401 does not resume', async () => {
    const box = fixture({})
    await box.session.resume()
    const before = box.log.length
    box.pairs.at(-1)!.unauthorized()
    box.pairs.at(-1)!.unauthorized()
    await box.session.check()
    expect(box.log.slice(before)).toEqual(['GET /auth/me'])
    expect(box.pairs.length).toBe(2)
  })

  test('check replaces the pair only when the identity changed', async () => {
    let signedOut = 0
    const box = fixture({}, { onSignedOut: () => { signedOut += 1 } })
    box.signIn({ ...bob, impersonator: ada })
    await box.session.resume()
    await box.session.check()
    expect(box.pairs.length).toBe(2)
    box.signIn(ada) // auth ended the impersonation in place (MaximumDuration): no 401, no 4401
    await box.session.check()
    expect(box.session.identity.value?.impersonator).toBeUndefined()
    expect(box.session.pair.value.identity).toBe('password:u-1')
    expect(box.pairs.map((pair) => pair.ended)).toEqual([true, true, false])
    box.signIn(null) // another tab signed out
    await box.session.check()
    expect(box.session.identity.value).toBeNull()
    expect(signedOut).toBe(1)
  })

  test('check takes the fresh identity of the same subject and keeps its pair', async () => {
    const box = fixture({})
    box.signIn(ada)
    await box.session.resume()
    box.signIn({ ...ada, name: 'Ada L.', roles: [] }) // an admin removed her role meanwhile
    await box.session.check()
    expect(box.session.identity.value).toMatchObject({ name: 'Ada L.', roles: [] })
    expect(box.pairs.map((pair) => pair.ended)).toEqual([true, false])
  })

  test('a redirect logout stops a pending retry from serving the identity again', async () => {
    jest.useFakeTimers()
    try {
      let signedOut = 0
      const box = fixture({}, { providers: [{ name: 'company', label: 'Company SSO', prefix: '/auth/oidc/company' }], navigate: () => undefined, onSignedOut: () => { signedOut += 1 } })
      box.signIn({ ...ada, provider: 'company' })
      await box.session.resume()
      box.meAnswers(503)
      box.pairs.at(-1)!.unauthorized()
      await box.session.check().catch(() => undefined) // retry pending
      await box.session.logout()
      box.meAnswers(200) // the cookie lives until the provider's logout route ran
      jest.advanceTimersByTime(60_000)
      await box.session.check()
      expect(box.session.identity.value).toBeNull()
      expect(box.pairs.every((pair) => pair.ended)).toBe(true)
      expect(signedOut).toBe(0)
    } finally {
      jest.useRealTimers()
    }
  })

  test('a change asked for after a redirect logout serves the new identity', async () => {
    const box = fixture({ 'POST /auth/password/login': () => { box.signIn(ada); return reply(200, ada) } }, { providers: [{ name: 'company', label: 'Company SSO', prefix: '/auth/oidc/company' }], navigate: () => undefined })
    box.signIn({ ...ada, provider: 'company' })
    await box.session.resume()
    await box.session.logout() // the navigation was cancelled: the page lives on
    expect(await box.session.login({ identifier: 'ada', password: 'secret' })).toEqual({})
    expect(box.session.identity.value?.provider).toBe('password')
    expect(box.pairs.at(-1)).toMatchObject({ key: 'password:u-1', ended: false })
  })

  test('an impersonation is looked at again every minute', async () => {
    jest.useFakeTimers()
    try {
      const box = fixture({})
      box.signIn({ ...bob, impersonator: ada })
      await box.session.resume()
      const reads = () => box.log.filter((entry) => entry === 'GET /auth/me').length
      const before = reads()
      box.signIn(ada)
      jest.advanceTimersByTime(59_999)
      await quiet()
      expect(reads()).toBe(before)
      jest.advanceTimersByTime(1)
      await quiet()
      expect([reads(), box.session.pair.value.identity]).toEqual([before + 1, 'password:u-1'])
      jest.advanceTimersByTime(180_000) // no impersonation: no poll
      await quiet()
      expect(reads()).toBe(before + 1)
    } finally {
      jest.useRealTimers()
    }
  })

  test('a refused change keeps its own error when /auth/me fails too', async () => {
    jest.useFakeTimers()
    try {
      const box = fixture({ 'POST /auth/password/login': () => reply(401, { code: 'invalid_credentials' }) })
      box.meAnswers(502)
      await expect(box.session.login({ identifier: 'ada', password: 'wrong' })).rejects.toMatchObject({ code: 'invalid_credentials' })
    } finally {
      jest.useRealTimers()
    }
  })

  test('an unreadable /auth/me after a 4401 retries until a pair serves again', async () => {
    jest.useFakeTimers()
    try {
      let signedOut = 0
      const box = fixture({}, { onSignedOut: () => { signedOut += 1 } })
      box.signIn(ada)
      await box.session.resume()
      box.meAnswers(503)
      box.pairs.at(-1)!.unauthorized()
      await quiet()
      const reads = () => box.log.filter((entry) => entry === 'GET /auth/me').length
      const before = reads()
      expect(box.pairs.at(-1)?.ended).toBe(true)
      // After 1 s, then after 2 more.
      for (const [wait, asked] of [[999, 0], [1, 1], [1999, 1], [1, 2]] as const) {
        jest.advanceTimersByTime(wait)
        await quiet()
        expect([wait, reads() - before]).toEqual([wait, asked])
      }
      box.meAnswers(200)
      box.signIn(null)
      jest.advanceTimersByTime(4000)
      await quiet()
      expect(box.pairs.at(-1)?.ended).toBe(false)
      jest.advanceTimersByTime(60_000)
      await quiet()
      expect(reads() - before).toBe(3)
      expect(box.session.identity.value).toBeNull()
      expect(signedOut).toBe(1)
    } finally {
      jest.useRealTimers()
    }
  })

  test('a look at the session that is not answered is made again; the pair serves on until somebody else is there', async () => {
    jest.useFakeTimers()
    try {
      const box = fixture({})
      box.signIn(ada)
      await box.session.resume()
      box.meAnswers(503)
      box.signIn(bob) // in another tab
      await expect(box.session.check()).rejects.toMatchObject({ status: 503 })
      expect(box.pairs.at(-1)).toMatchObject({ key: 'password:u-1', ended: false })
      box.meAnswers(200)
      jest.advanceTimersByTime(1000)
      await quiet()
      expect(box.pairs.at(-1)).toMatchObject({ key: 'password:u-2', ended: false })
    } finally {
      jest.useRealTimers()
    }
  })

  test('a server that never answers who it is holds nobody up for more than ten seconds', async () => {
    jest.useFakeTimers()
    try {
      const { session } = fixture({}, { fetch: ((_, init) => new Promise((_resolve, reject) => { init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason as Error)) })) as typeof globalThis.fetch })
      const began = session.resume().then(() => 'read', (error: Error) => error.name)
      await quiet()
      jest.advanceTimersByTime(10_000)
      expect(await began).toBe('TimeoutError')
    } finally {
      jest.useRealTimers()
    }
  })

  test('nor one whose answer begins and never ends', async () => {
    jest.useFakeTimers()
    try {
      const { session } = fixture({}, { fetch: (() => Promise.resolve({ ok: true, status: 200, json: () => new Promise(() => undefined) })) as unknown as typeof globalThis.fetch })
      const began = session.resume().then(() => 'read', (error: Error) => error.name)
      await quiet()
      jest.advanceTimersByTime(10_000)
      expect(await began).toBe('TimeoutError')
    } finally {
      jest.useRealTimers()
    }
  })

  test('a login that is never answered fails after half a minute, and what was asked for behind it goes on', async () => {
    jest.useFakeTimers()
    try {
      const { session } = fixture({}, { fetch: ((path: string) => (path.endsWith('/login') ? new Promise(() => undefined) : Promise.resolve(reply(200, bob)))) as unknown as typeof globalThis.fetch })
      const login = session.login({ identifier: 'bob', password: 'x' }).then(() => 'in', (error: Error) => error.name)
      const check = session.check()
      await quiet()
      jest.advanceTimersByTime(29_000)
      await quiet()
      expect(session.identity.value).toBeNull()
      jest.advanceTimersByTime(1_000)
      expect(await login).toBe('TimeoutError')
      await check
      expect(session.identity.value).toMatchObject({ subject: bob.subject })
    } finally {
      jest.useRealTimers()
    }
  })

  test('a sign-out asked for while a dev user signs in ends the session of that one', async () => {
    const box = fixture({
      'POST /auth/dev/login': () => { box.signIn({ ...bob, provider: 'dev_login' }); return reply(200, bob) },
      'POST /auth/dev/logout': () => { box.signIn(null); return reply(204) },
    })
    await Promise.all([box.session.devLogin('u-2'), box.session.logout()])
    expect(box.log).toContain('POST /auth/dev/logout')
    expect(box.session.identity.value).toBeNull()
  })

  test('hasRole denies whatever it is not told', () => {
    expect(hasRole({ ...ada, roles: ['admin', 'user'] }, 'admin')).toBe(true)
    expect(hasRole({ ...ada, roles: ['administrator'] }, 'admin')).toBe(false)
    expect(hasRole({ ...bob, roles: [], impersonator: { ...ada, roles: ['admin'] } }, 'admin')).toBe(false)
    expect(hasRole({ provider: 'password', subject: 'u-3', active: true } as SessionIdentity, 'admin')).toBe(false)
    expect(hasRole(null, 'admin')).toBe(false)
  })
  test('identityKey', () => {
    expect(identityKey(null)).toBe('')
    expect(identityKey({ ...bob, impersonator: ada })).toBe('password:u-1>password:u-2')
  })
})

test('a change without an answer ends after a while, and the way out behind it is open', async () => {
  const never = (init: RequestInit | undefined) => new Promise<Response>((_, reject) => init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason as Error)))
  const { session, signIn, log } = fixture({ 'DELETE /auth/impersonation': never, 'POST /auth/password/logout': () => reply(204) }, { patience: 20 })
  signIn({ ...bob, impersonator: ada })
  await session.resume()
  const stop = session.stopImpersonating()
  const out = session.logout()
  expect(await stop.catch((error: Error) => error.name)).toBe('TimeoutError')
  await out
  expect(log).toContain('POST /auth/password/logout')
})

test('a change that finds nobody signed in any more says so; the sign-out is the only one that was meant to', async () => {
  let ended = 0
  const { session, signIn } = fixture({ 'DELETE /auth/impersonation': () => reply(401, { code: 'unauthenticated' }), 'POST /auth/password/logout': () => { signIn(null); return reply(204) } }, { onSignedOut: () => { ended += 1 } })
  signIn({ ...bob, impersonator: ada })
  await session.resume()
  signIn(null)
  expect(await session.stopImpersonating().catch((error: AuthError) => error.status)).toBe(401)
  expect([session.identity.value, ended]).toEqual([null, 1])
  signIn(ada)
  await session.resume()
  await session.logout()
  expect([session.identity.value, ended]).toEqual([null, 1])
})

test('a sign-out does not wait for a look at the session, and several looks at once are one', async () => {
  let hangs = false
  const log: string[] = []
  const { session, signIn } = fixture({}, {
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      log.push(`${init?.method ?? 'GET'} ${String(input)}`)
      if (hangs && String(input) === '/auth/me') return new Promise<Response>(() => undefined)
      if (String(input) === '/auth/password/logout') { hangs = false; return reply(204) }
      return log.some((entry) => entry.startsWith('POST')) ? reply(401) : reply(200, ada)
    }) as typeof globalThis.fetch,
  })
  signIn(ada)
  await session.resume()
  log.length = 0
  hangs = true
  // The way back to the window: both events, and a call that was refused at the same time.
  const looks = [session.check(), session.check(), session.check()]
  await quiet()
  expect(log).toEqual(['GET /auth/me'])
  await session.logout()
  await Promise.all(looks)
  expect(log).toEqual(['GET /auth/me', 'POST /auth/password/logout', 'GET /auth/me'])
  expect(session.identity.value).toBeNull()
})

test('the list of the development users is not waited for without an end', async () => {
  const { session } = fixture({ 'GET /auth/dev/users': () => new Promise<Response>(() => undefined) }, { patience: 20 })
  expect(await session.devUsers().catch((error: Error) => error.name)).toBe('TimeoutError')
})

describe('safeRedirect', () => {
  test.each([
    ['/tasks?board=1#top', '/tasks?board=1#top'],
    [['/a', '/b'], '/a'],
    ['//evil.example/x', '/'],
    ['/\\evil.example', '/'],
    ['https://evil.example', '/'],
    ['javascript:alert(1)', '/'],
    ['tasks', '/'],
    ['/a\nb', '/'],
    ['/a\\b', '/'],
    [undefined, '/'],
    [42, '/'],
    ['/' + 'a'.repeat(2048), '/'],
  ])('%p -> %p', (raw, expected) => {
    expect(safeRedirect(raw)).toBe(expected)
  })

  test('fallback and login href', () => {
    expect(safeRedirect('//x', '/home')).toBe('/home')
    const { session } = fixture({})
    expect(session.loginHref({ name: 'github', label: 'GitHub', prefix: '/auth/github' }, '/tasks?x=1')).toBe('/auth/github/login?return_to=%2Ftasks%3Fx%3D1')
    expect(session.loginHref({ name: 'github', label: 'GitHub', prefix: '/auth/github' }, '//evil')).toBe('/auth/github/login?return_to=%2F')
  })
})
