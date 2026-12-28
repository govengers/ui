// What the sites produce themselves: the monthly temperature log, read from the recorder, and the
// inspection of the pressure receivers.
import { sites, type SiteId } from '../model/folders'
import { lastDay, monthName, parts, plusDays } from '../model/time'
import type { Day } from '../model/types'
import { between } from './chance'
import { printDay } from './print'
import type { Fact, LogSheet, Sheet } from './types'

const rooms: Record<SiteId, { name: string; celsius: number }[]> = {
  nordhafen: [{ name: 'Hall 1', celsius: -24 }, { name: 'Hall 2', celsius: -24 }, { name: 'Pharma', celsius: 5 }],
  ostertor: [{ name: 'Hall 1', celsius: -22 }, { name: 'Hall 2', celsius: -26 }, { name: 'Dock', celsius: 2 }],
  brueckenfeld: [{ name: 'Hall 1', celsius: -22 }, { name: 'Dock', celsius: 2 }],
}
export const siteName = (id: SiteId): string => sites.find((site) => site.id === id)!.name
const managers: Record<SiteId, string> = { nordhafen: 'Henrik Aldag', ostertor: 'Leyla Sandkamp', brueckenfeld: 'Henrik Aldag' }

/** `ostertor-2026-12` */
export function temperatureLog(key: string): Sheet[] {
  const [site, yearText, monthText] = key.split('-') as [SiteId, string, string]
  const [year, month] = [Number(yearText), Number(monthText)]
  const last = parts(lastDay(year, month))[2]
  // One day in some months a room is late: the door stood open, a fan had ice.
  const late = between(`${key}late`, 0, 3) === 0 ? between(`${key}day`, 3, last - 2) : 0
  const days = Array.from({ length: last }, (_, index): LogSheet['days'][number] => {
    const date = index + 1
    return {
      id: `day-${date}`, day: date, ...(date === late ? { late: true } : {}),
      values: rooms[site].map(({ name, celsius }, room) => {
        const low = celsius * 10 - between(`${key}${name}${date}low`, 3, 14)
        const high = celsius * 10 + between(`${key}${name}${date}high`, 1, 13)
        return [low, date === late && room === 0 ? celsius * 10 + between(`${key}${date}`, 24, 41) : high]
      }),
    }
  })
  return [{
    kind: 'log', from: 'velbrink', site: siteName(site), month: `${monthName(month)} ${year}`,
    rooms: rooms[site].map(({ name, celsius }) => ({ name, target: `${celsius < 0 ? '\u2212' : '+'}${Math.abs(celsius)} \u00b0C` })),
    days,
    remarks: [{ id: 'remark', text: late === 0 ? 'All values inside the tolerance of 2 degrees.' : `Day ${late}: ${between(key, 0, 1) === 0 ? 'fan 2 iced up, defrosted by hand, back in range after 48 minutes' : 'door 3 stood open while a lorry was unloaded, back in range after 35 minutes'}. No goods affected.` }],
    signedBy: managers[site], signedOn: plusDays(lastDay(year, month), 1),
  }]
}

interface Receiver {
  name: string
  site: SiteId
  litres: number
  bar: number
  built: number
  serial: string
  /** Least and found thickness of the wall, tenths of a millimetre. */
  wall: [least: number, found: number]
}
export const receivers: Record<string, Receiver> = {
  A1: { name: 'Receiver A1', site: 'nordhafen', litres: 1600, bar: 25, built: 2011, serial: '18809', wall: [92, 108] },
  B2: { name: 'Receiver B2', site: 'nordhafen', litres: 2500, bar: 25, built: 2011, serial: '18822', wall: [100, 116] },
  S1: { name: 'Pump separator S1', site: 'nordhafen', litres: 3200, bar: 16, built: 2014, serial: '20157', wall: [84, 97] },
  C1: { name: 'Receiver C1', site: 'ostertor', litres: 1250, bar: 25, built: 2016, serial: '21340', wall: [88, 101] },
  S2: { name: 'Pump separator S2', site: 'ostertor', litres: 2100, bar: 16, built: 2016, serial: '21341', wall: [78, 92] },
  D1: { name: 'Receiver D1', site: 'brueckenfeld', litres: 900, bar: 25, built: 2018, serial: '22875', wall: [80, 95] },
  S3: { name: 'Pump separator S3', site: 'brueckenfeld', litres: 1400, bar: 16, built: 2018, serial: '22876', wall: [72, 86] },
}
/** Every second year. */
export const nextInspection = (inspected: Day): Day => `${Number(inspected.slice(0, 4)) + 2}${inspected.slice(4)}`
/** `B2:2027-01-08`; the scan of that one has a faint year. */
export function inspection(key: string): Sheet[] {
  const [id, inspected] = key.split(':') as [string, Day]
  const { name, site, litres, bar, built, serial, wall } = receivers[id]!
  const [year] = parts(inspected)
  const millimetres = (tenths: number): string => `${(tenths / 10).toFixed(1)} mm`
  const facts: Fact[] = [
    { id: 'object', label: 'Object', text: `${name}, ammonia, ${siteName(site)}, machine room` },
    { id: 'volume', label: 'Volume', text: `${litres.toLocaleString('en-GB')} l` },
    { id: 'pressure', label: 'Allowed pressure', text: `${bar} bar at \u221230 to +50 \u00b0C` },
    { id: 'built', label: 'Built', text: `${built}, serial ${serial}` },
  ]
  return [{
    kind: 'certificate', from: 'eckwardt', number: `P-${String(year).slice(2)}-${serial.slice(-3)}`, title: 'Inspection of a pressure receiver', facts, inspected,
    ...(id === 'B2' && year === 2027 ? { wear: 'scan' as const, faint: String(year + 2) } : {}),
    tests: [
      { id: 'test-1', what: 'Papers of the last inspection', required: 'complete', found: 'complete' },
      { id: 'test-2', what: 'Outside: corrosion, supports, insulation', required: 'no damage', found: 'no damage' },
      { id: 'test-3', what: 'Inside, by endoscope', required: 'no cracks', found: 'no cracks' },
      { id: 'test-4', what: 'Wall, thinnest of 24 points', required: millimetres(wall[0]), found: millimetres(wall[1]) },
      { id: 'test-5', what: 'Strength, water, 30 minutes', required: `${(bar * 1.43).toFixed(1)} bar`, found: 'held' },
      { id: 'test-6', what: 'Safety valve opens at', required: `${bar}.0 bar`, found: `${(bar + between(serial, 0, 4) / 10).toFixed(1)} bar` },
    ],
    findings: [{ id: 'finding', text: id === 'B2' && year === 2027 ? 'Paint on the lower flange flakes off over 20 cm. Repair with the next service.' : 'No findings.' }],
    result: { id: 'result', text: 'The receiver may stay in operation.' },
    next: { id: 'next', label: 'Next inspection by', text: printDay(nextInspection(inspected)) },
  }]
}
export const inspectionTitle = (id: string, inspected: Day): string => `${receivers[id]!.name}, inspection ${printDay(inspected).replace(/^\d+ /, '')}`
