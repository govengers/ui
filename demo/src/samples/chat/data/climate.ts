// The museum's climate log: six showcases, every ten minutes from Friday morning to Monday evening. The
// loggers' own text file, written when somebody opens it.
import { on, later, dayOf, timeOf } from '../time'

const from = on(15, '09:00')
const until = on(18, '18:00')

export interface Reading { at: string; showcase: number; humidity: number; warmth: number }
/** Close to 50 % and 19.4 °C, with the breath of a building: a little drier and warmer after noon. */
export function readings(): Reading[] {
  const all: Reading[] = []
  let at = from
  for (let step = 0; at <= until; step += 1, at = later(at, 10)) {
    const day = Math.sin(((step / 6 + 9 - 15) / 24) * 2 * Math.PI)
    for (let showcase = 1; showcase <= 6; showcase += 1) {
      const own = Math.sin(step * 0.7 + showcase * 2.1) * 0.2
      all.push({ at, showcase, humidity: Math.round((50 - day * 0.6 + own) * 10) / 10, warmth: Math.round((19.4 + day * 0.3 + own / 2) * 10) / 10 })
    }
  }
  return all
}
export const climateHead = ['Date', 'Time', 'Showcase', 'Humidity in %', 'Temperature in °C'] as const
export const climateRow = ({ at, showcase, humidity, warmth }: Reading): string[] => [dayOf(at), timeOf(at), String(showcase), humidity.toFixed(1), warmth.toFixed(1)]
/** The file as the loggers write it. */
export const climateLog = (): string => [climateHead, ...readings().map(climateRow)].map((row) => row.join(';')).join('\r\n')
