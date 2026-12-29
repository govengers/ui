// The two long lists of the company's settings: every time zone, found by its town, and the languages.
import type { ListOption } from '../../ui/listbox'

/** Each language named in itself, so that people find theirs whatever the current one is. */
export const languages = ['en', 'de'].map((code) => ({ value: code, label: new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code }))

/** The one of them that a page speaks which knows its country, too: `en` of `en-GB`. */
export const languageOf = (locale: string): string => new Intl.Locale(locale).language

/** All of them by town, the one of this computer first. `Intl.supportedValuesOf` leaves UTC out in Chrome. */
export function timezones(here: string): ListOption[] {
  const own = Intl.DateTimeFormat().resolvedOptions().timeZone
  const all = [...new Set([own, 'UTC', ...Intl.supportedValuesOf('timeZone')])]
  return all.map((zone) => {
    const [town = zone, ...region] = zone.replaceAll('_', ' ').split('/').reverse()
    return { value: zone, label: town, hint: [...region.reverse(), ...(zone === own ? [here] : [])].join(', ') || undefined }
  })
}

/** One of them where there is no list around it: "London, Europe". */
export const zoneName = (zone: string): string => zone.replaceAll('_', ' ').split('/').reverse().join(', ')

/** "14:32, GMT+1": what the clock says there. Empty while nothing is chosen. */
export function timeThere(zone: string | undefined, now: Date, locale: string): string {
  if (!zone) return ''
  return new Intl.DateTimeFormat(locale, { timeZone: zone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(now)
}
