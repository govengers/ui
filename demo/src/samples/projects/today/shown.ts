// Whether the entry can be seen: without room for both, the list covers it, and a key that answers from anywhere
// on the page would answer what nobody has opened.
import { inject, provide, type InjectionKey } from 'vue'

const key: InjectionKey<() => boolean> = Symbol('shown')
export const provideShown = (isShown: () => boolean): void => provide(key, isShown)
export const useShown = (): (() => boolean) => inject(key, () => true)
