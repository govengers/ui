// stage: whether this runs on a development system or in production. What is for developers only asks here
// and nowhere else, and what nobody has said is production: a tool is never open to customers by mistake.

export type Stage = 'dev' | 'prod'

/** `said`: what the server wrote into the page, `<meta name="stage" content="dev">`. */
export const stageOf = (developing: boolean | undefined, said: string | null | undefined): Stage => (developing || said === 'dev' ? 'dev' : 'prod')

/** `dev`: on development systems. `admins`: there, and in production for admins. `false`: nowhere. */
export type Open = 'dev' | 'admins' | false

/** Whether a tool for developers is there for this person. */
export const isOpen = (to: Open, admin = false, at: Stage = stage): boolean => to !== false && (at === 'dev' || (to === 'admins' && admin))

/** The dev server says it by itself; one build for all systems hears it from its server, when the page is asked for. */
export const stage: Stage = stageOf(import.meta.env?.DEV, typeof document === 'undefined' ? undefined : document.querySelector<HTMLMetaElement>('meta[name="stage"]')?.content)
