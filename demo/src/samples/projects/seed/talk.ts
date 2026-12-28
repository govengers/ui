// What was said and noted before the visit began: the comments and events of the issues a visitor
// opens first, the status notes, the bell. Moments are the wall time of the company.
import type { Entry, Note, Notice } from '../model'

/** 'support' is no person: the reports of customers come in under that name. */
export const entries: Entry[] = [
  { id: 'a1', issue: 'FW-214', by: 'tomasz', at: '2027-01-28T10:14:00', change: { what: 'status', from: 'todo', to: 'doing' } },
  { id: 'a2', issue: 'FW-214', by: 'tomasz', at: '2027-02-02T15:41:00', text: 'Reproduced on 3 of 5 boards. Below 2.6 V the radio loses its parent and never asks for a new one. With the old antenna match it recovers in 4 seconds, with rev C not at all.' },
  { id: 'a3', issue: 'FW-214', by: 'matteo', at: '2027-02-03T09:05:00', text: 'That fits my measurement: rev C is 2.1 dB down at the band edge. I rework the match in HW-88 and bring you two boards.' },
  { id: 'a4', issue: 'FW-214', by: 'tomasz', at: '2027-02-03T09:12:00', change: { what: 'waits', issue: 'HW-88' } },
  { id: 'a5', issue: 'FW-214', by: 'tomasz', at: '2027-02-10T08:31:00', text: '@Ines the first reworked board holds the mesh through 40 brown-outs. It draws 3 µA more in sleep. Do we accept that for the pilot?' },
  { id: 'a6', issue: 'FW-209', by: 'leyla', at: '2027-02-05T09:20:00', change: { what: 'status', from: 'todo', to: 'doing' } },
  { id: 'a7', issue: 'FW-209', by: 'leyla', at: '2027-02-09T16:48:00', change: { what: 'review', to: 'ines' } },
  { id: 'a8', issue: 'FW-209', by: 'leyla', at: '2027-02-09T16:49:00', text: 'Without a clock the controller now repeats the last full day it knows. I left it without power for 26 hours: the schedule came back 40 seconds after the first contact with the mesh.' },
  { id: 'a9', issue: 'HW-88', by: 'matteo', at: '2027-02-09T17:20:00', text: 'Two boards reworked, return loss 14 dB across the band. The last measurement runs this morning.' },
  { id: 'a10', issue: 'APP-131', by: 'daniel', at: '2027-02-09T11:02:00', change: { what: 'review', to: 'priya' } },
  { id: 'a11', issue: 'FW-228', by: 'support', at: '2027-02-10T08:05:00', text: 'From support: two installers report that the display flickers at the lowest brightness. Both units have board rev B and firmware 0.9.4.' },
  { id: 'a14', issue: 'HW-97', by: 'support', at: '2027-02-09T13:40:00', text: 'An installer hears a creak at two of eight units when the middle key is pressed. All eight sit on plaster, none on wood.' },
  { id: 'a15', issue: 'APP-145', by: 'support', at: '2027-02-09T10:12:00', text: 'After the import of a floor plan the rooms are in the order they were drawn in, not by floor. The customer has 31 rooms.' },
  { id: 'a12', issue: 'APP-139', by: 'priya', at: '2027-02-05T11:36:00', change: { what: 'cycle', from: null, to: 29 } },
  { id: 'a13', issue: 'HW-87', by: 'bjoern', at: '2027-02-09T15:22:00', change: { what: 'status', from: 'doing', to: 'done' } },
]

/** The newest status note of a project. */
export const notes: Note[] = [
  { id: 'note-fw10', project: 'fw10', by: 'ines', at: '2027-02-08T10:30:00', health: 'atRisk', text: 'The radio freeze hangs on FW-214. It can slip to {2027-02-26} before the pre-scan reaches the booked test lab. Everything else is on plan.' },
  { id: 'note-cert', project: 'cert', by: 'ruth', at: '2027-02-09T14:10:00', health: 'atRisk', text: 'The lab is booked from {2027-03-08} to {2027-03-19} and needs five units with the frozen radio table on the first day.' },
  { id: 'note-pilot', project: 'pilot', by: 'henrike', at: '2027-02-08T16:45:00', health: 'onTrack', text: 'Housings and relays are here. Boards follow as soon as the antenna match is confirmed.' },
]

export const notifications: Omit<Notice, 'body'>[] = [
  { id: 'n1', title: 'HW-87 Fixture for the end-of-line test is done', route: '/issues/HW-87', by: 'bjoern', createdAt: '2027-02-09T15:22:00', readAt: null },
  { id: 'n2', title: 'Ruth Zellmer wrote a note on Radio certification', route: '/timeline?project=cert', by: 'ruth', createdAt: '2027-02-09T14:10:00', readAt: null },
  { id: 'n3', title: 'Priya Raghunathan added APP-139 to cycle 29', route: '/issues/APP-139', by: 'priya', createdAt: '2027-02-05T11:36:00', readAt: '2027-02-05T13:02:00' },
]
