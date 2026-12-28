// UpdateHint's logic: whether the server runs another build than the bundle, and a version check
// that runs at most once per gap however often it is triggered (interval, tab shown, reconnect).

/** Values a build carries when it has no real version: such a side never asks for a reload. */
const unversioned = /^(|dev|development|local|unknown)$/i

function normal(version: string | null | undefined): string {
  return (version ?? '').trim().replace(/^v(?=\d)/, '')
}

/** Whether a build has a version at all. */
export const versioned = (version: string | null | undefined): boolean => !unversioned.test(normal(version))

/** Whether `server` is a known version other than the bundle's (a rollback counts too). */
export function outdated(bundle: string, server: string | null | undefined): boolean {
  return versioned(bundle) && versioned(server) && normal(bundle) !== normal(server)
}

export interface VersionCheck {
  /**
   * Runs the check unless one is in flight (answers that one) or the last started less than `gap`
   * ms ago: then one run is scheduled for the end of the gap and answered, so a trigger is never
   * lost. Resolves to the version, undefined when the check failed.
   */
  run(): Promise<string | undefined>
  /** Drops the scheduled run (unmount). */
  stop(): void
}

/** Starts `run` after `ms`, answers its cancel. */
export type Schedule = (run: () => void, ms: number) => () => void

const timeout: Schedule = (run, ms) => {
  const id = setTimeout(run, ms)
  return () => clearTimeout(id)
}

/** A server that has not said it by then does not say it: the next occasion asks again. In ms. */
const patience = 30_000

/** A failed check answers undefined; the next trigger tries again once the gap has passed. */
export function createVersionCheck(check: () => Promise<string | null | undefined>, gap: number, now: () => number = Date.now, schedule: Schedule = timeout): VersionCheck {
  let last: number | undefined
  let inFlight: Promise<string | undefined> | undefined
  let trailing: Promise<string | undefined> | undefined
  let cancel: (() => void) | undefined
  const due = (): boolean => last === undefined || now() - last >= gap
  const start = (): Promise<string | undefined> => {
    last = now()
    let given = (): void => undefined
    inFlight = Promise.race([Promise.resolve().then(check), new Promise<undefined>((resolve) => { given = timeout(() => resolve(undefined), patience) })])
      .then((version) => version ?? undefined, () => undefined)
      .finally(() => {
        given()
        inFlight = undefined
      })
    return inFlight
  }
  return {
    run() {
      if (inFlight !== undefined) return inFlight
      if (due()) return start()
      trailing ??= new Promise((resolve) => {
        cancel = schedule(() => {
          trailing = undefined
          cancel = undefined
          resolve(inFlight ?? (due() ? start() : undefined))
        }, last! + gap - now())
      })
      return trailing
    },
    stop() {
      cancel?.()
      cancel = undefined
      trailing = undefined
    },
  }
}
