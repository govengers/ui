// Who wrote what when. The years hold 18, 14, 11, 12, 9, 10 and 9 letters; those of 2020 are due now.
import type { Day, Id } from '../model/types'
import { letterTitle, type ThemeName } from '../papers/letters'
import { at } from '../model/time'
import { ok, step, type Given } from './make'

const list: Record<number, [theme: ThemeName, partner: Id, day: string][]> = {
  2020: [
    ['contact', 'norvik', '01-21'], ['audit', 'ruhnau', '02-11'], ['yard', 'grotjahn', '03-02'], ['roadworks', 'port', '03-19'], ['tax', 'hartig', '03-24'], ['tooWarm', 'aldenkamp', '05-07'], ['warmAnswer', 'aldenkamp', '05-19'],
    ['waterReport', 'halvard', '06-17'], ['charges', 'tessmer', '06-24'], ['waterAnswer', 'halvard', '07-02'], ['pallets', 'norvik', '07-09'], ['alarm', 'luedemann', '08-13'], ['contact', 'brackmann', '09-01'], ['more', 'rindorf', '09-22'], ['prices', 'harkemper', '10-15'], ['prices', 'brackmann', '11-10'], ['christmas', 'harkemper', '12-03'], ['christmas', 'norvik', '12-08'],
  ],
  2021: [
    ['pallets', 'norvik', '01-12'], ['tax', 'hartig', '03-16'], ['audit', 'ruhnau', '04-13'], ['tooWarm', 'rindorf', '06-08'], ['warmAnswer', 'rindorf', '06-17'], ['charges', 'tessmer', '06-28'], ['pallets', 'norvik', '07-08'], ['yard', 'grotjahn', '07-19'], ['alarm', 'luedemann', '08-30'], ['more', 'brunnhuber', '09-14'], ['prices', 'harkemper', '10-19'], ['prices', 'quandel', '11-04'], ['christmas', 'harkemper', '12-02'], ['christmas', 'cityworks', '12-09'],
  ],
  2022: [['pallets', 'norvik', '01-11'], ['contact', 'cityworks', '02-08'], ['tax', 'hartig', '03-22'], ['roadworks', 'port', '05-05'], ['charges', 'tessmer', '06-27'], ['pallets', 'norvik', '07-07'], ['audit', 'ruhnau', '09-06'], ['more', 'rindorf', '09-20'], ['prices', 'harkemper', '10-18'], ['prices', 'cityworks', '11-15'], ['christmas', 'harkemper', '12-06']],
  2023: [['pallets', 'norvik', '01-10'], ['tax', 'hartig', '03-14'], ['alarm', 'luedemann', '04-04'], ['tooWarm', 'morvane', '06-13'], ['warmAnswer', 'morvane', '06-22'], ['charges', 'tessmer', '06-26'], ['pallets', 'norvik', '07-06'], ['audit', 'ruhnau', '09-05'], ['more', 'brunnhuber', '09-19'], ['prices', 'harkemper', '10-17'], ['contact', 'aldenkamp', '11-07'], ['christmas', 'norvik', '12-07']],
  2024: [['pallets', 'norvik', '01-09'], ['tax', 'hartig', '03-12'], ['charges', 'tessmer', '06-25'], ['pallets', 'norvik', '07-04'], ['yard', 'grotjahn', '07-22'], ['audit', 'ruhnau', '09-10'], ['prices', 'harkemper', '10-15'], ['prices', 'luedemann', '11-12'], ['christmas', 'harkemper', '12-05']],
  2025: [['pallets', 'norvik', '01-14'], ['tax', 'hartig', '03-18'], ['roadworks', 'port', '04-08'], ['alarm', 'luedemann', '05-27'], ['charges', 'tessmer', '06-24'], ['pallets', 'norvik', '07-10'], ['more', 'stellwagen', '09-16'], ['audit', 'ruhnau', '10-07'], ['prices', 'harkemper', '10-21'], ['christmas', 'harkemper', '12-04']],
  2026: [['pallets', 'norvik', '01-13'], ['tax', 'hartig', '03-17'], ['contact', 'tessmer', '05-12'], ['pallets', 'norvik', '07-09'], ['audit', 'ruhnau', '09-08'], ['more', 'brunnhuber', '09-22'], ['prices', 'harkemper', '10-20'], ['tooWarm', 'rindorf', '12-17'], ['warmAnswer', 'rindorf', '12-29']],
}

const claim: Partial<Given> = {
  tags: ['Claim 2020'], paperCopy: 'binder claims, sheet 3',
  hold: { reason: 'Insurance claim water damage Ostertor 2020, still open', by: 'marta', at: at('2026-03-03 10:20') },
}
/** The last one of 2026 was read by Henrik before it went out. */
const read: Partial<Given> = {
  source: 'created', state: 'approved',
  route: { askedBy: 'ines', at: '2026-12-30 11:15', due: '2027-01-06', message: 'Is the 26 minutes right?', steps: [step('henrik', ok('henrik', '2027-01-04 08:50', 'Yes, from the recorder of the dock.'))] },
}
export const letters = (): Given[] => Object.entries(list).flatMap(([year, all]) => all.map(([theme, partner, monthDay]): Given => {
  const date: Day = `${year}-${monthDay}`
  return {
    paper: `letter:${theme}:${partner}:${date}`, title: letterTitle(theme, partner, date), type: 'letter', folder: `letters-${year}`, partner, date,
    source: theme === 'warmAnswer' || theme === 'waterReport' ? 'created' : 'scan',
    ...(theme.startsWith('water') ? claim : {}), ...(date === '2026-12-29' ? read : {}),
  }
}))
