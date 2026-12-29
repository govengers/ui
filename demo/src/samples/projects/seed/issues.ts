// The issues at the start: 101, in the cycles 28 to 30, the backlog and triage. Every sum on every
// view is counted from these rows (projects.test.ts has the figures).
import type { IssueRow, Status, Team } from '../model'

const w1 = '2027-02-01', w2 = '2027-02-08', w3 = '2027-02-15', w4 = '2027-02-22'
/** What a row says beyond the columns: only what differs from the usual. */
type Extra = Partial<Pick<IssueRow, 'priority' | 'labels' | 'blockedBy' | 'started' | 'finished' | 'due' | 'added' | 'rolled' | 'reviewer'>>
let place = 0
const row = (cycle: number | null, status: Status) => (id: string, title: string, project: string | null, assignee: string | null, estimate: number | null, week: string | null, extra: Extra = {}): Omit<IssueRow, 'text'> => ({
  id, title, team: id.split('-')[0] as Team, project, status, assignee, estimate, cycle, week, position: ++place * 1024, priority: 'medium', labels: [], blockedBy: [],
  started: null, finished: null, due: null, added: null, left: [], rolled: [], reviewer: null, ...extra,
})

const done29 = row(29, 'done'), review = row(29, 'review'), doing = row(29, 'doing'), todo = row(29, 'todo')
const next = row(30, 'todo'), backlog = row(null, 'backlog'), triage = row(null, 'triage'), done28 = row(28, 'done')
const d = (started: string, finished: string, extra: Extra = {}): Extra => ({ started: `2027-${started}`, finished: `2027-${finished}`, ...extra })

export const issues: Omit<IssueRow, 'text'>[] = [
  // Cycle 29, open: 19 issues, 32 days
  review('FW-206', 'Roll back when the second image fails its signature', 'fw10', 'jonas', 2, w2, { started: '2027-02-04', priority: 'high', labels: ['update', 'security'], reviewer: 'tomasz' }),
  review('FW-209', 'Keep the schedule when the clock is lost', 'fw10', 'leyla', 2, w2, { started: '2027-02-05', priority: 'high', labels: ['schedule'], reviewer: 'ines' }),
  doing('FW-211', 'Bring the sleep current down to 14 µA', 'fw10', 'leyla', 2, w2, { started: '2027-02-09', labels: ['power'] }),
  doing('FW-212', 'Detect an open window from the temperature slope', 'fw10', 'ines', 1, w2, { started: '2027-02-09', labels: ['heating'] }),
  doing('FW-214', 'Radio drops off the mesh after a brown-out', 'fw10', 'tomasz', 3, w2, { started: '2027-01-28', priority: 'urgent', labels: ['radio', 'bug'], blockedBy: ['HW-88'], due: '2027-02-11', rolled: [{ cycle: 28, added: null, days: 3, to: 29 }] }),
  todo('FW-217', 'Frost protection below 5 °C without a schedule', 'fw10', 'ines', 1, w2, { priority: 'high', labels: ['heating'], due: '2027-02-12' }),
  todo('FW-218', 'Factory reset by holding both keys for 8 seconds', 'fw10', 'ines', 1, w2, { labels: ['service'], rolled: [{ cycle: 28, added: null, days: 1, to: 29 }] }),
  todo('FW-219', 'Keep the last 20 faults across a reset', 'fw10', 'tomasz', 2, w2, { labels: ['service'], added: '2027-02-04' }),
  todo('FW-221', 'Freeze the radio parameter table', 'fw10', 'tomasz', 1, w2, { priority: 'high', labels: ['radio'], blockedBy: ['FW-214'], due: '2027-02-12' }),
  doing('HW-88', 'Rework the antenna match on board rev C', 'pilot', 'matteo', 2, w2, { started: '2027-02-03', priority: 'high', labels: ['radio', 'board'], due: '2027-02-10' }),
  doing('HW-89', 'Heat soak at 55 °C for 72 hours', 'pilot', 'bjoern', 2, w2, { started: '2027-02-08', labels: ['test'] }),
  todo('HW-90', 'Second source for the relay', 'launch', 'henrike', 1, w2, { priority: 'low', labels: ['purchasing'] }),
  todo('HW-91', 'Populate 12 boards of rev C', 'pilot', 'matteo', 2, w2, { priority: 'high', labels: ['board'], blockedBy: ['HW-88'], due: '2027-02-12' }),
  review('HW-92', 'Label with serial number and QR code', 'pilot', 'henrike', 1, w2, { started: '2027-02-08', labels: ['housing'], reviewer: 'ruth' }),
  review('APP-131', 'Pair a controller by scanning its QR code', 'app', 'daniel', 2, w2, { started: '2027-02-03', priority: 'high', labels: ['pairing'], due: '2027-02-11', reviewer: 'priya' }),
  doing('APP-134', 'Commissioning report as a PDF', 'app', 'daniel', 2, w2, { started: '2027-02-09', labels: ['report'] }),
  doing('APP-137', 'Say why a firmware update is refused', 'app', 'carla', 1, w2, { started: '2027-02-10', labels: ['update'] }),
  todo('APP-138', 'Work offline in basements', 'app', 'priya', 3, w2, { labels: ['pairing'] }),
  todo('APP-139', 'Take room names from the floor plan import', 'app', 'priya', 1, w2, { priority: 'low', labels: ['rooms'], added: '2027-02-05' }),

  // Cycle 29, done: 22 issues, 38 days
  done29('HW-82', 'Relay rated for 100,000 cycles', 'pilot', 'henrike', 1, w1, d('01-29', '02-01', { labels: ['board'], rolled: [{ cycle: 28, added: null, days: 1, to: 29 }] })),
  done29('FW-194', 'Start in under two seconds', 'fw10', 'ines', 2, w1, d('02-01', '02-02', { labels: ['power'] })),
  done29('FW-196', 'Debounce the rotary knob', 'fw10', 'leyla', 1, w1, d('02-01', '02-02', { labels: ['input'] })),
  done29('HW-81', 'Measure the radiated power of rev B', 'cert', 'bjoern', 2, w1, d('01-28', '02-02', { labels: ['radio', 'test'], rolled: [{ cycle: 28, added: null, days: 2, to: 29 }] })),
  done29('FW-198', 'Longer watchdog timeout while the flash is erased', 'r3', 'jonas', 1, w1, d('02-02', '02-03', { labels: ['update'] })),
  done29('HW-83', 'Solder profile for the new sensor', 'pilot', 'matteo', 2, w1, d('02-01', '02-03', { labels: ['board'] })),
  done29('APP-128', 'Cut the start of the app from 3.1 s to 1.4 s', 'app', 'daniel', 2, w1, d('01-29', '02-03', { labels: ['speed'], rolled: [{ cycle: 28, added: null, days: 2, to: 29 }] })),
  done29('FW-199', 'Checksum for the settings page', 'fw10', 'tomasz', 2, w1, d('02-01', '02-04', { labels: ['storage'] })),
  done29('HW-84', 'Order 60 housings in traffic white', 'pilot', 'henrike', 1, w1, d('02-02', '02-04', { labels: ['purchasing', 'housing'] })),
  done29('APP-129', 'Invite a second installer', 'app', 'priya', 2, w1, d('02-01', '02-04', { labels: ['accounts'] })),
  done29('FW-201', 'Keep the network keys in the secure element', 'fw10', 'leyla', 3, w1, d('02-02', '02-05', { priority: 'high', labels: ['security'] })),
  done29('FW-203', 'Valve calibration drifts after 200 strokes', 'fw10', 'tomasz', 2, w1, d('02-03', '02-05', { labels: ['heating', 'bug'] })),
  done29('FW-215', 'Sensor falls to one reading a second when the display is on', 'fw10', 'tomasz', 1, w1, d('02-04', '02-05', { labels: ['bug'], added: '2027-02-02' })),
  done29('HW-86', 'Drop test from 1.2 m in six orientations', 'pilot', 'bjoern', 2, w1, d('02-03', '02-05', { labels: ['test', 'housing'] })),
  done29('APP-136', 'Retry pairing without leaving the room list', 'app', 'daniel', 2, w1, d('02-04', '02-05', { labels: ['pairing'] })),
  done29('FW-205', 'Report the supply voltage in the status frame', 'fw10', 'ines', 1, w1, d('02-05', '02-08', { labels: ['power'] })),
  done29('HW-85', 'Gasket for the wall plate', 'pilot', 'henrike', 1, w2, d('02-04', '02-08', { labels: ['housing'] })),
  done29('APP-126', 'Group rooms by floor', 'app', 'carla', 1, w2, d('02-05', '02-08', { labels: ['rooms'] })),
  done29('APP-130', 'Dark theme for the plant room', 'app', 'priya', 2, w1, d('02-03', '02-08', { labels: ['display'] })),
  done29('FW-200', 'Sign images in the build pipeline', 'fw10', 'jonas', 3, w1, d('02-03', '02-09', { priority: 'high', labels: ['security', 'update'] })),
  done29('HW-87', 'Fixture for the end-of-line test', 'pilot', 'bjoern', 2, w2, d('02-05', '02-09', { labels: ['test'], added: '2027-02-03' })),
  done29('APP-133', 'Show the signal strength of each room', 'app', 'carla', 2, w1, d('02-03', '02-09', { labels: ['rooms', 'radio'] })),

  // Cycle 30, planned: 17 issues, 34 days
  next('FW-207', 'Clock change skips a step of the schedule', 'r3', 'jonas', 2, w3, { priority: 'high', labels: ['schedule', 'bug'] }),
  next('FW-220', 'Update over the mesh, one hop at a time', 'fw10', 'tomasz', 3, w3, { labels: ['update', 'radio'] }),
  next('FW-222', 'Duty cycle log for the test lab', 'cert', 'tomasz', 1, w3, { priority: 'high', labels: ['radio'] }),
  next('FW-223', 'Fall back to the second temperature sensor', 'fw10', 'leyla', 2, w3, { labels: ['heating'] }),
  next('FW-224', 'Learn the heating curve of each room', 'fw10', 'leyla', 3, w4, { labels: ['heating'] }),
  next('FW-225', 'Refuse commands older than 30 seconds', 'fw10', 'jonas', 1, w4, { labels: ['security'] }),
  next('FW-226', 'Release notes for 1.0', 'fw10', 'ines', 1, w4, { priority: 'low', labels: ['docs'] }),
  next('FW-227', 'Support dump over the service port', 'trial', 'ines', 2, w3, { labels: ['service'] }),
  next('HW-93', 'Assemble 40 pilot units', 'pilot', 'matteo', 3, w3, { priority: 'high', labels: ['board'], blockedBy: ['HW-91'] }),
  next('HW-94', 'First run of the end-of-line test', 'pilot', 'bjoern', 3, w4, { labels: ['test'], blockedBy: ['HW-93'] }),
  next('HW-95', 'Packaging for the installer set', 'trial', 'henrike', 2, w3, { labels: ['housing'] }),
  next('HW-96', 'Audit the housing supplier', 'launch', 'henrike', 1, w4, { labels: ['purchasing'] }),
  next('APP-140', 'Start a firmware update from the room list', 'app', 'daniel', 3, w3, { labels: ['update'] }),
  next('APP-141', 'Signature of the installer on the report', 'app', 'daniel', 2, w4, { labels: ['report'] }),
  next('APP-142', 'Commissioning in French and Italian', 'app', 'carla', 2, w3, { labels: ['text'] }),
  next('APP-143', 'Warn when two controllers share a room', 'app', 'priya', 2, w4, { labels: ['rooms'] }),
  next('APP-144', 'Pairing with a screen reader', 'app', 'carla', 1, w4, { labels: ['access'] }),

  // No cycle: 3 in triage, 6 in the backlog
  triage('FW-228', 'Display flickers at 10 % brightness', null, null, null, null, { priority: 'none', labels: ['bug'] }),
  triage('HW-97', 'Wall plate creaks when pressed', null, null, null, null, { priority: 'none' }),
  triage('APP-145', 'Rooms are out of order after an import', null, null, null, null, { priority: 'none', labels: ['bug'] }),
  backlog('FW-180', 'Bridge to thermostats of other makers', null, null, 5, null, { priority: 'low', labels: ['radio'] }),
  backlog('FW-188', 'Presence from the trend of the CO2 sensor', null, null, 3, null, { priority: 'low', labels: ['heating'] }),
  backlog('FW-192', 'Shorter pairing interval while the app is open', 'fw10', null, 1, null, { labels: ['pairing'] }),
  backlog('HW-78', 'Cheaper display with the same viewing angle', 'launch', null, 3, null, { priority: 'low', labels: ['purchasing'] }),
  backlog('APP-112', 'Compare two rooms over a week', null, null, 3, null, { priority: 'low', labels: ['rooms'] }),
  backlog('APP-119', 'Export readings as a CSV file', null, null, 1, null, { labels: ['report'] }),

  // Cycle 28, done: 34 issues, 60 days; what the flow report looks back on
  done28('FW-171', 'Split the flash into two image slots', 'fw10', 'jonas', 3, null, d('01-18', '01-22')),
  done28('FW-173', 'Read the humidity sensor twice a minute', 'fw10', 'leyla', 1, null, d('01-18', '01-19')),
  done28('FW-174', 'Dim the display after 20 seconds', 'fw10', 'leyla', 1, null, d('01-19', '01-20')),
  done28('FW-176', 'Rejoin the mesh after a lost parent', 'fw10', 'tomasz', 3, null, d('01-18', '01-26')),
  done28('FW-177', 'Relay must not click at night', 'r3', 'jonas', 2, null, d('01-25', '01-27')),
  done28('FW-179', 'Store 30 days of readings', 'fw10', 'leyla', 3, null, d('01-20', '01-26')),
  done28('FW-182', 'Knob turns the wrong way on rev B', 'fw10', 'ines', 1, null, d('01-18', '01-18')),
  done28('FW-183', 'Count the resets of the watchdog', 'r3', 'jonas', 1, null, d('01-28', '01-29')),
  done28('FW-185', 'Show that the valve moves', 'fw10', 'ines', 1, null, d('01-20', '01-21')),
  done28('FW-186', 'Frost alarm reaches the app within 60 seconds', 'fw10', 'ines', 2, null, d('01-22', '01-27')),
  done28('FW-189', 'Pairing code expires after 5 minutes', 'fw10', 'tomasz', 2, null, d('01-25', '01-28')),
  done28('FW-190', 'Valve runs shut on a power cut', 'fw10', 'tomasz', 3, null, d('01-19', '01-29')),
  done28('FW-191', 'Test bench for the heating curve', 'fw10', 'leyla', 2, null, d('01-26', '01-28')),
  done28('FW-193', 'Read the board revision at the start', 'fw10', 'jonas', 1, null, d('01-27', '01-27')),
  done28('HW-69', 'Move the temperature sensor away from the relay', 'pilot', 'matteo', 3, null, d('01-18', '01-21')),
  done28('HW-70', 'Review of the rev C schematic', 'pilot', 'matteo', 2, null, d('01-21', '01-25')),
  done28('HW-71', 'Order the rev C boards', 'pilot', 'henrike', 1, null, d('01-26', '01-26')),
  done28('HW-72', 'Housing latch breaks at the third opening', 'pilot', 'henrike', 2, null, d('01-18', '01-28')),
  done28('HW-73', 'Sample of the matt white lacquer', 'launch', 'henrike', 1, null, d('01-20', '01-22')),
  done28('HW-74', 'Creepage distance on the mains side', 'cert', 'matteo', 2, null, d('01-26', '01-28')),
  done28('HW-75', 'Screw terminal for 2.5 mm² wire', 'pilot', 'matteo', 1, null, d('01-28', '01-29')),
  done28('HW-76', 'Measure the standby draw', 'cert', 'bjoern', 1, null, d('01-18', '01-19')),
  done28('HW-77', 'Burn-in rack for 24 units', 'pilot', 'bjoern', 3, null, d('01-20', '01-27')),
  done28('HW-79', 'Drawing for the wall plate', 'pilot', 'bjoern', 1, null, d('01-27', '01-28')),
  done28('APP-115', 'Import a floor plan from a PDF', 'app', 'daniel', 3, null, d('01-18', '01-25')),
  done28('APP-116', 'Sign in with a company account', 'app', 'priya', 2, null, d('01-18', '01-21')),
  done28('APP-117', 'Show which rooms are not paired yet', 'app', 'carla', 2, null, d('01-18', '01-21')),
  done28('APP-118', 'Copy a schedule to another room', 'app', 'priya', 2, null, d('01-21', '01-26')),
  done28('APP-120', 'Map of the controllers by signal', 'app', 'daniel', 3, null, d('01-25', '01-29')),
  done28('APP-121', 'Undo a deleted room', 'app', 'carla', 1, null, d('01-25', '01-26')),
  done28('APP-122', 'Battery hint for remote sensors', 'app', 'carla', 1, null, d('01-26', '01-28')),
  done28('APP-123', 'Keep the screen on while pairing', 'app', 'daniel', 1, null, d('01-22', '01-22')),
  done28('APP-124', 'Crash when the camera is refused', 'app', 'priya', 1, null, d('01-27', '01-27')),
  done28('APP-125', 'Search rooms by number', 'app', 'priya', 1, null, d('01-28', '01-29')),
]
