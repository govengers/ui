// The people and the plan at the start: who builds the R4, a room controller for heating, and until
// when. A fictional company; the moment of the seed is Wednesday 10.02.2027, 09:12.
import type { Cycle, Gate, Person, Phase, Project, Proposal } from '../model'

const company: Omit<Person, 'position'>[] = [
  { id: 'ines', name: 'Ines Kallweit', role: 'Firmware lead', team: 'FW', capacity: 3 },
  { id: 'tomasz', name: 'Tomasz Wieczorek', role: 'Radio firmware', team: 'FW', capacity: 4 },
  { id: 'leyla', name: 'Leyla Aydın', role: 'Firmware', team: 'FW', capacity: 4, away: { from: '2027-02-15', to: '2027-02-19', why: 'Vacation' } },
  { id: 'jonas', name: 'Jonas Riedmüller', role: 'Firmware', team: 'FW', capacity: 4 },
  { id: 'henrike', name: 'Henrike Vossen', role: 'Hardware lead', team: 'HW', capacity: 3 },
  { id: 'matteo', name: 'Matteo Ferrante', role: 'Board design', team: 'HW', capacity: 4 },
  { id: 'bjoern', name: 'Björn Ekdahl', role: 'Test bench', team: 'HW', capacity: 4 },
  { id: 'priya', name: 'Priya Raghunathan', role: 'App lead', team: 'APP', capacity: 3 },
  { id: 'daniel', name: 'Daniel Osei', role: 'App', team: 'APP', capacity: 4 },
  { id: 'carla', name: 'Carla Meixner', role: 'App, three days a week', team: 'APP', capacity: 2.5 },
  { id: 'ruth', name: 'Ruth Zellmer', role: 'Quality and approvals', team: null, capacity: 0 },
  { id: 'anselm', name: 'Anselm Brandt', role: 'Product', team: null, capacity: 0 },
]
export const people: Person[] = company.map((person, position) => ({ ...person, position }))

export const projects: Omit<Project, 'position'>[] = [
  { id: 'fw10', name: 'Firmware 1.0', lead: 'ines', health: 'atRisk', goal: 'A signed release that heats, sleeps and updates without a visit.' },
  { id: 'pilot', name: 'Pilot build', lead: 'henrike', health: 'onTrack', goal: '40 controllers from the final board, built on our own line.' },
  { id: 'cert', name: 'Radio certification', lead: 'ruth', health: 'atRisk', goal: 'Test report and declaration of conformity for the R4.' },
  { id: 'app', name: 'Installer app', lead: 'priya', health: 'onTrack', goal: 'An installer commissions a home of 12 rooms in 25 minutes.' },
  { id: 'trial', name: 'Field trial', lead: 'anselm', health: 'onTrack', goal: '12 homes, four weeks, no visit caused by the controller.' },
  { id: 'launch', name: 'Series launch', lead: 'anselm', health: 'onTrack', goal: 'First 1,200 controllers leave the warehouse in May.' },
  { id: 'r3', name: 'R3 upkeep 2.8', lead: 'jonas', health: 'onTrack', goal: 'The last planned release for the controller in the field.' },
]

export const phases: Phase[] = [
  { id: 'fw-core', project: 'fw10', name: 'Core functions', start: '2027-01-11', end: '2027-01-29', after: [], done: true },
  { id: 'fw-radio', project: 'fw10', name: 'Radio freeze', start: '2027-02-01', end: '2027-02-12', after: ['fw-core'] },
  { id: 'fw-rc', project: 'fw10', name: 'Release candidate', start: '2027-02-22', end: '2027-03-19', after: ['fw-radio'] },
  { id: 'pi-board', project: 'pilot', name: 'Board rev C', start: '2027-01-11', end: '2027-02-12', after: [] },
  { id: 'pi-build', project: 'pilot', name: 'Assembly, 40 units', start: '2027-02-15', end: '2027-02-26', after: ['pi-board'] },
  { id: 'ce-scan', project: 'cert', name: 'Pre-scan in house', start: '2027-02-22', end: '2027-02-26', after: ['fw-radio', 'pi-board'] },
  { id: 'ce-lab', project: 'cert', name: 'Test lab', start: '2027-03-08', end: '2027-03-19', after: ['ce-scan', 'pi-build'], fixed: { why: 'Booked with the lab', next: '2027-04-19', cost: 4800, currency: 'EUR' } },
  { id: 'ce-doc', project: 'cert', name: 'Report and declaration', start: '2027-03-22', end: '2027-04-09', after: ['ce-lab'] },
  { id: 'ap-pair', project: 'app', name: 'Pairing and reports', start: '2027-01-11', end: '2027-02-26', after: [] },
  { id: 'ap-beta', project: 'app', name: 'Beta, 6 installers', start: '2027-03-01', end: '2027-03-26', after: ['ap-pair', 'pi-build'] },
  { id: 'ap-store', project: 'app', name: 'Store release', start: '2027-03-29', end: '2027-04-16', after: ['ap-beta'] },
  { id: 'tr-homes', project: 'trial', name: '12 homes', start: '2027-03-08', end: '2027-04-02', after: ['pi-build'] },
  { id: 'tr-eval', project: 'trial', name: 'Evaluation', start: '2027-04-05', end: '2027-04-16', after: ['tr-homes'] },
  { id: 'la-order', project: 'launch', name: 'Tooling and first order', start: '2027-03-22', end: '2027-04-23', after: [] },
  { id: 'la-ship', project: 'launch', name: 'First deliveries', start: '2027-05-03', end: '2027-05-28', after: ['la-order', 'ce-doc', 'tr-eval', 'ap-store', 'fw-rc'] },
  { id: 'r3-fix', project: 'r3', name: 'Fixes', start: '2027-01-18', end: '2027-02-12', after: [] },
  { id: 'r3-out', project: 'r3', name: 'Release 2.8', start: '2027-02-15', end: '2027-03-05', after: ['r3-fix'] },
]

export const gates: Gate[] = [
  { id: 'g-design', project: 'pilot', name: 'Design frozen', date: '2027-01-29', needs: [{ text: 'Rev C schematic reviewed', issue: 'HW-70' }], signers: [{ person: 'henrike', at: '2027-01-28T14:20:00' }, { person: 'ines', at: '2027-01-28T16:05:00' }, { person: 'ruth', at: '2027-01-29T09:40:00' }] },
  { id: 'g-pilot', project: 'pilot', name: 'Release for pilot', date: '2027-02-26', needs: [{ text: 'Radio table frozen', issue: 'FW-221' }, { text: '40 units through the end-of-line test', issue: 'HW-94' }], signers: [{ person: 'henrike', at: null }, { person: 'ines', at: null }, { person: 'ruth', at: null }] },
  { id: 'g-sale', project: 'launch', name: 'Release for sale', date: '2027-04-30', needs: [{ text: 'Declaration of conformity signed', phase: 'ce-doc' }, { text: 'Field trial evaluated', phase: 'tr-eval' }], signers: [{ person: 'anselm', at: null }, { person: 'ruth', at: null }, { person: 'henrike', at: null }] },
]

/** Accepting it moves the phase. */
export const proposals: Proposal[] = [
  { id: 'p1', phase: 'ce-scan', by: 'ruth', to: 'ines', at: '2027-02-09T17:10:00', start: '2027-03-01', end: '2027-03-05', reason: 'Björn runs the end-of-line test in the week of {2027-02-22} and needs the chamber. We still finish before the lab, with no day to spare.' },
]

/** Closed cycles are frozen; cycle 28 also has its issues, 29 and 30 are counted from theirs. */
const closed: Omit<Cycle, 'id'>[] = [
  { number: 26, start: '2026-12-07', end: '2026-12-18', state: 'done', planned: 64, done: 57 },
  { number: 27, start: '2027-01-04', end: '2027-01-15', state: 'done', planned: 66, done: 61 },
  { number: 28, start: '2027-01-18', end: '2027-01-29', state: 'done', planned: 69, done: 60 },
  { number: 29, start: '2027-02-01', end: '2027-02-12', state: 'current' },
  { number: 30, start: '2027-02-15', end: '2027-02-26', state: 'next' },
]
export const cycles: Cycle[] = closed.map((cycle) => ({ ...cycle, id: String(cycle.number) }))
