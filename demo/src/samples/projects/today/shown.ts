// How the entry stands on the page. Without room for both, the list covers it, and a key that answers from anywhere
// on the page would answer what nobody has opened. And whether it came by itself, to the place of one that was
// answered: then a press may still be meant for that one. What somebody has picked, or found there, takes the first press.
import { inject, provide, type InjectionKey } from 'vue'

export interface Shown { isShown: () => boolean; arrived: () => boolean }
const key: InjectionKey<Shown> = Symbol('shown')
export const provideShown = (shown: Shown): void => provide(key, shown)
export const useShown = (): Shown => inject(key, { isShown: () => true, arrived: () => false })
