// A new version while somebody looks round: after a while the server runs the next one, and the bar says
// so. This server lives in the page, so "Reload" only takes the number over and what was changed stays.
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { parseChangelogs, type ReleaseLine } from '../../../../ui/changelog'
import type { Clock } from '../../fake/clock'
import { useSample } from '../sample'
import { history } from './history'

/** As a project keeps them, one file per line and language; each of them says what can be tried here. */
export const files: Record<'en' | 'de', Record<string, string>> = {
  en: {
    '/changelog/2.5.md': `# 2.5 - What is still to come in

The orders add up what waits for payment, and how much of it is late.

## 2.5.0 - 2027-01-14

### Features
- The sum stands at the foot of the orders, with what is late beside it, and follows every payment. [Look at the open ones](/orders?tab=open)
- The search knows orders by their number, on every page.
- A payment that was marked by mistake is taken back with Undo.

### Fixes
- The due date of an order no longer moves by a day when the clocks change.
`,
    '/changelog/2.4.md': `# 2.4 - What waits for you

Requests from colleagues stand above the news until they are answered.

## 2.4.2 - 2026-12-09

### Fixes
- Long customer names no longer push the total off the row.

## 2.4.0 - 2026-11-24

### Features
- The number on the bell counts the requests that wait for you, not everything that happened.
- One press marks a notification as unread again.
`,
    ...history.en,
  },
  de: {
    '/changelog/2.5.md': `# 2.5 - Was noch hereinkommt

Die Bestellungen rechnen zusammen, was auf Zahlung wartet und wie viel davon überfällig ist.

## 2.5.0 - 2027-01-14

### Features
- Die Summe steht unter den Bestellungen, daneben was überfällig ist, und folgt jeder Zahlung. [Die offenen ansehen](/orders?tab=open)
- Die Suche kennt Bestellungen auf jeder Seite auch mit ihrer Nummer.
- Eine Zahlung, die aus Versehen eingetragen wurde, nimmt „Rückgängig“ zurück.

### Fixes
- Das Fälligkeitsdatum verschiebt sich bei der Zeitumstellung nicht mehr um einen Tag.
`,
    '/changelog/2.4.md': `# 2.4 - Was auf dich wartet

Anfragen von Kollegen stehen über den Neuigkeiten, bis sie beantwortet sind.

## 2.4.2 - 2026-12-09

### Fixes
- Lange Kundennamen schieben die Summe nicht mehr aus der Zeile.

## 2.4.0 - 2026-11-24

### Features
- Die Zahl an der Glocke zählt die Anfragen, die auf dich warten, nicht alles, was passiert ist.
- Ein Druck macht eine Mitteilung wieder ungelesen.
`,
    ...history.de,
  },
}
const releases = { en: parseChangelogs(files.en).lines, de: parseChangelogs(files.de).lines }

/** Long enough to have looked round, short enough to see it happen. */
const soon = 45_000

interface Running {
  version: Ref<string>
  latest: Ref<string>
  /** What ran before a reload brought the new one: the notes mark off what came after it. */
  before: Ref<string | undefined>
}
const running = new WeakMap<Clock, Running>()

export function useRelease(): Running & { releases: ComputedRef<ReleaseLine[]>; reload: () => void } {
  const { locale } = useI18n({ useScope: 'global' })
  const { clock } = useSample()
  let state = running.get(clock)
  if (state === undefined) {
    const latest = ref('2.4.2')
    state = { version: ref(latest.value), latest, before: ref() }
    running.set(clock, state)
    clock.after(soon, () => { latest.value = '2.5.0' })
  }
  const { version, latest, before } = state
  const reload = (): void => void setTimeout(() => {
    before.value = version.value
    version.value = latest.value
  }, 700)
  return { version, latest, before, releases: computed(() => releases[locale.value === 'de' ? 'de' : 'en']), reload }
}
