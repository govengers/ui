// Two files of the job of `offer.ts`, for the demos of what lists and shows files: the offer as it is sent, printed
// from OfferPage.vue with the PageViewer, and the section of its sash rail. Both are real and open in what opens them.
import offerPdf from './offer-2214.pdf?url'
import profileDxf from './profile-1905-rev-C.dxf?url'

export const offerFile = { name: 'Offer 2214 box windows.pdf', type: 'application/pdf', size: 37_662, href: offerPdf } as const
export const profileFile = { name: 'profile-1905-rev-C.dxf', size: 1_229, href: profileDxf } as const
