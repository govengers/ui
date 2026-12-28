// What Ines writes with one or a few.
import type { Message } from '../types'
import { marked, sayIn } from './say'

const seun = sayIn('seun')
const petra = sayIn('petra')
const matteo = sayIn('matteo')

export const talks: readonly Message[] = [
  seun('s1', 18, '17:28', 'ines', 'Can you send me a photo of gallery 2 for the museum\'s newsletter?'),
  seun('s2', 18, '17:31', 'seun', 'Tomorrow, the light is better before nine.'),
  seun('s3', 19, '08:22', 'seun', 'Photo as promised.', { files: ['f7'] }),
  seun('s4', 19, '08:23', 'seun', 'Do you have five minutes before ten? The museum wants to move the press tour to Thursday, 16:00.'),
  sayIn('wiebke')('c1', 18, '18:12', 'wiebke', 'The climate log for showcases 1 to 6 looks good: 50\u00a0% relative humidity, 19.4\u00a0°C. May I put my loggers into 8 to 11 tomorrow?', { files: ['f10'] }),
  petra('h1', 14, '10:02', 'petra', 'The felt for the bases comes tomorrow.'),
  petra('h2', 14, '10:06', 'ines', 'Good, Jonas is waiting for it.', { reactions: [marked('agree', 'petra')] }),
  sayIn('hanne')('n1', 15, '11:48', 'hanne', 'I still need your receipt from the trade fair, 64.80 EUR, for the year-end close.'),
  matteo('b1', 15, '15:12', 'ines', 'When is rev D out?'),
  matteo('b2', 15, '15:20', 'matteo', 'Monday after lunch.'),
  sayIn('seun-tobias-luc')('o1', 18, '15:41', 'seun', 'When do the next crates come?'),
  sayIn('seun-tobias-luc')('o2', 18, '15:50', 'luc', 'Three crates tomorrow, 07:00 at ramp 2.', { reactions: [marked('agree', 'seun', 'tobias')] }),
]
