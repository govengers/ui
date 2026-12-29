// Work instructions, in the form every works council knows: scope, dangers, protection, what to do,
// first aid. Version 6 of the ammonia alarm came with the alarm in two stages, version 7 has a new assembly
// point and a new number.
import type { Fact, InstructionSheet, Para, Sheet } from './types'

type Section = InstructionSheet['sections'][number]
const section = (id: string, sort: Section['sort'], heading: string, ...items: string[]): Section => ({ id, sort, heading, items: items.map((text, index): Para => ({ id: `${id}.${index + 1}`, text })) })
const sheet = (number: string, title: string, area: string, version: string, sections: Section[], phones: Fact[]): Sheet[] => [{ kind: 'instruction', from: 'velbrink', number, title: { id: 'title', text: title }, area, version, sections, phones }]
const phone = (id: string, label: string, text: string): Fact => ({ id: `phone-${id}`, label, text })
const fire = phone('fire', 'Fire brigade', '112')
const guards = phone('guards', 'Control room Lüdemann', '+49 4933 1100')

export function ammonia(version: number): Sheet[] {
  const [stages, latest] = [version >= 6, version >= 7]
  const from = latest ? '25 January 2027' : stages ? '2 June 2025' : '12 May 2025'
  return sheet('BA-03', 'Ammonia alarm', 'Nordhafen, machine room and pump room', `Version ${version}, valid from ${from}`, [
    section('scope', 'scope', 'What this is for', 'For everybody at the site when the horn sounds and the yellow lamp over the machine room turns.'),
    section('danger', 'danger', 'Dangers', 'Ammonia burns eyes, skin and lungs. You smell it long before it harms you: go at once, do not look for the leak.', 'It is lighter than air and gathers under the roof. In cold, damp air it creeps along the floor.'),
    section('protect', 'protect', 'Protection', 'Escape masks hang at both doors of the machine room. Use them only to get out.', 'Only the two trained persons on the list may go in, together, with breathing apparatus.'),
    section('act', 'act', 'When the alarm sounds',
      stages ? 'First stage, 200 ppm: leave the machine room, close the door, call the technician on duty.' : 'Leave the machine room, close the door, call the technician on duty.',
      stages ? 'Second stage, 500 ppm: press the emergency stop beside the door. The plant and the ventilation switch by themselves.' : 'Press the emergency stop beside the door. Switch the ventilation on by hand.',
      'Warn everybody in the hall. Leave across the wind, not with it.',
      latest ? 'Assembly point: car park at gate 2. The lorry yard lies downwind of the new condensers.' : 'Assembly point: lorry yard at gate 1.',
      'The site manager counts everybody and tells the fire brigade who is missing.'),
    section('aid', 'aid', 'First aid', 'Eyes: rinse with water for 15 minutes, lids open. Skin: water, take off wet clothing.', 'Breathed in: fresh air, sit upright, call 112 even if it seems to pass.'),
    section('after', 'after', 'Afterwards', 'Nobody goes back in before the technical manager has measured less than 20 ppm and signed the log.'),
  ], [
    fire,
    phone('duty', 'Technician on duty', latest ? '+49 4931 80447-99' : '+49 4931 80447-20'),
    phone('head', 'Henrik Aldag', '+49 4931 5520-31'),
  ])
}
export const instructions: Record<string, () => Sheet[]> = {
  alone: () => sheet('BA-01', 'Alone in the cold room', 'All cold rooms below \u221218 \u00b0C', 'Version 4, valid from 11 January 2027', [
    section('scope', 'scope', 'What this is for', 'For everybody who goes into a cold room while nobody else is near.'),
    section('danger', 'danger', 'Dangers', 'After 20 minutes fingers and judgement get slow. Fog at the door hides forklifts.'),
    section('protect', 'protect', 'Protection', 'Cold store suit, gloves, boots. Wear the radio on the chest, not in the pocket.'),
    section('act', 'act', 'What to do', 'Tell the shift leader when you go in, and when you come out.', 'Stay 30 minutes at most, then warm up for 15.', 'If the door does not open: push the green button, then use the axe beside the frame.'),
    section('aid', 'aid', 'First aid', 'White fingers: warm them slowly, never rub them. Call the first-aider.'),
  ], [phone('shift', 'Shift leader', '201'), fire]),
  forklift: () => sheet('BA-05', 'Forklift, check before the shift', 'All sites', 'Version 3, valid from 6 May 2024', [
    section('scope', 'scope', 'What this is for', 'For every driver, before the first trip of the shift. It takes four minutes.'),
    section('danger', 'danger', 'Dangers', 'Ice on tyres and forks. Brakes grip later at \u221225 \u00b0C.'),
    section('act', 'act', 'What to check', 'Forks, chains, tyres: no cracks, no ice.', 'Brake, steering, horn, blue light: try them in the yard.', 'Battery: above 80 per cent, no smell, no wet case.', 'Write it into the truck book. A fault: take the key out and hang up the red card.'),
  ], [phone('shop', 'Quandel workshop', '+49 4938 7120'), phone('shift', 'Shift leader', '201')]),
  arrival: () => sheet('BA-07', 'Goods in, measuring the temperature', 'Docks of all sites', 'Version 5, valid from 2 September 2025', [
    section('scope', 'scope', 'What this is for', 'For every delivery of frozen or chilled goods.'),
    section('act', 'act', 'What to do', 'Before unloading, measure three cartons: front, middle and back of the lorry.', 'Frozen goods: \u221218 \u00b0C or colder. For a short time \u221215 \u00b0C is allowed at the surface.', 'Too warm: leave the goods on the lorry, take a photo of the display, call the customer.', 'Write the three values on the delivery note.'),
    section('after', 'after', 'Afterwards', 'Clean the probe and put it back into the case with the certificate.'),
  ], [phone('office', 'Office Nordhafen', '+49 4931 5520-0')]),
  power: () => sheet('BA-09', 'Power failure', 'All sites', 'Version 2, valid from 17 October 2022', [
    section('scope', 'scope', 'What this is for', 'For the shift leader when the light goes out and the compressors stop.'),
    section('danger', 'danger', 'Dangers', 'A closed room warms by about one degree in eight hours. An open door takes twenty minutes for the same.'),
    section('act', 'act', 'What to do', 'Keep every door shut. Nobody loads, nobody unloads.', 'Call City Works and ask how long it will take. Longer than two hours: call Henrik Aldag.', 'When the power is back, start the compressors one after the other, ten minutes apart.'),
    section('after', 'after', 'Afterwards', 'Print the temperature log of the day and send it to the office.'),
  ], [phone('works', 'City Works, faults', '+49 4938 600-111'), guards]),
}
