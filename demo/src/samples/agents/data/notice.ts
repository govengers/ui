// The notice to the guests of Saturday, part by part, each with its shorter wording. A version of it is any
// choice of these parts (rules/revise.ts).
import { atRisk, free, strongestGust } from './saturday'

const list = (last: string): string => atRisk.map(({ sailing }) => sailing).join(', ').replace(/, ([^,]*)$/, ` ${last} $1`)
/** What the shorter wording leaves out, and nothing else. */
export const strongest = Math.max(...atRisk.map(({ wind }) => wind))

export interface Part { long: string; short: string }
export const noticeTitle = 'Notice to guests'
export const rule = '---'
export const english: readonly Part[] = [
  { long: '**Saturday, 21 Nov 2026: strong wind, sailings at risk**', short: '**Saturday, 21 Nov: strong wind**' },
  { long: `We expect wind of up to ${strongest} m/s with gusts of up to ${strongestGust} m/s. The ${list('and')} from Ormsund to Tarnholm may not take place. We decide on Friday at 16:00 and write to you again.`, short: `The ${list('and')} to Tarnholm may be cancelled. We decide on Friday at 16:00 and write to you again.` },
  { long: `You can move to the 07:05 or the 19:40 now, free of charge, or get your money back. These two have only ${free('cars')} places for cars, and whoever moves first gets one.`, short: `Move to the 07:05 or the 19:40 for free, or get your money back. They have ${free('cars')} places for cars: first come, first served.` },
]
export const german: readonly Part[] = [
  { long: '**Samstag, 21.11.2026: starker Wind, Fahrten unsicher**', short: '**Samstag, 21.11.: starker Wind**' },
  { long: `Wir erwarten Wind bis ${strongest} m/s, in Böen bis ${strongestGust} m/s. Die Fahrten um ${list('und')} Uhr von Ormsund nach Tarnholm fallen möglicherweise aus. Wir entscheiden am Freitag um 16:00 Uhr und schreiben Ihnen erneut.`, short: `Die Fahrten um ${list('und')} Uhr nach Tarnholm fallen vielleicht aus. Wir entscheiden am Freitag um 16:00 Uhr und schreiben Ihnen erneut.` },
  { long: `Sie können jetzt kostenlos auf 07:05 oder 19:40 Uhr umbuchen oder Ihr Geld zurückbekommen. Für Autos gibt es dort nur noch ${free('cars')} Plätze: Wer zuerst umbucht, bekommt einen.`, short: `Umbuchen auf 07:05 oder 19:40 Uhr ist kostenlos, oder Sie bekommen Ihr Geld zurück. Dort sind ${free('cars')} Plätze für Autos frei: Wer zuerst umbucht, bekommt einen.` },
]
/** The counter at Ormsund, for whoever would rather talk to somebody. */
export const phone = { english: 'Questions? Call the counter at Ormsund, 0800 441 020, daily from 05:30 to 21:00.', german: 'Fragen? Rufen Sie den Schalter in Ormsund an, 0800 441 020, täglich von 5:30 bis 21:00 Uhr.' }

const words = (parts: readonly Part[]): string[] => parts.map(({ long }) => long)
export const notice = [...words(english), rule, ...words(german)].join('\n\n')
