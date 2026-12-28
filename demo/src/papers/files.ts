// The files of the job of `offer.ts`, for the demos of what lists and shows files: the photographs of the visits, the
// offer as it is sent, printed from OfferPage.vue with the PageViewer, and the section of its sash rail. All are real and
// open in what opens them; `src` is the smaller picture a server makes of a photograph.
import after from '@/pictures/window-after.webp'
import bench from '@/pictures/sash-on-bench.webp'
import before from '@/pictures/window-before.webp'
import sill from '@/pictures/sill-rot.webp'
import offerPdf from './offer-2214.pdf?url'
import afterJpg from './photos/street-side-after.jpg?url'
import beforeJpg from './photos/street-side-before.jpg?url'
import benchJpg from './photos/sash-7-new-corner.jpg?url'
import sillJpg from './photos/sill-second-floor-left.jpg?url'
import profileDxf from './profile-1905-rev-C.dxf?url'

export const offerFile = { name: 'Offer 2214 box windows.pdf', type: 'application/pdf', size: 37_668, href: offerPdf } as const
export const profileFile = { name: 'profile-1905-rev-C.dxf', size: 1_229, href: profileDxf } as const
export const beforePhoto = { name: 'street-side-before.jpg', size: 127_510, href: beforeJpg, src: before, width: 1200, height: 800, alt: 'An old box window with flaking paint' } as const
export const sillPhoto = { name: 'sill-second-floor-left.jpg', size: 157_046, href: sillJpg, src: sill, width: 1200, height: 800, alt: 'Rotten wood under a window sill, with a folding rule laid against it' } as const
export const benchPhoto = { name: 'sash-7-new-corner.jpg', size: 150_555, href: benchJpg, src: bench, width: 860, height: 1290, alt: 'A window sash on a workbench with a new lower rail' } as const
export const afterPhoto = { name: 'street-side-after.jpg', size: 121_426, href: afterJpg, src: after, width: 1200, height: 800, alt: 'The same window, repaired and painted' } as const
