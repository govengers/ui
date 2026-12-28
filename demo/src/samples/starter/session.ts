// Who is at the desk: the visitor starts signed in, may sign out and come back as somebody else.
import { ref } from 'vue'
import type { NavigationGuard } from 'vue-router'
import type { LoginCredentials } from '../../../../ui/blocks/LoginForm/LoginForm.vue'
import type { Shown, Tables, User } from '../../fake/data'
import { company } from '../../fake/people'
import { useSample } from '../sample'

/** The name in the shell and the document title: the settings' own, once they are read. */
export const companyName = ref(company.name)

/** Of which visit the person has left; a new visit is signed in again. */
const signedOut = new WeakSet<object>()
const users = (): readonly User[] => useSample<Tables, Shown>().engine.store.tables.users

/** Whose account stands in the fields of the sign-in, and a colleague who may do less. */
export const suggested = (): [User, User] => [users()[0]!, users().find(({ role }) => role !== 'admin')!]

/** Any email of the house (or the part before the @) with the password "secret". */
export async function signIn({ identifier, password }: LoginCredentials): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 300)) // as long as a real server thinks
  const wanted = identifier.trim().toLowerCase()
  const user = users().find(({ email }) => email === wanted || email.split('@')[0] === wanted)
  if (user === undefined || password !== 'secret') throw Object.assign(new Error('invalid_credentials'), { code: 'invalid_credentials' })
  useSample().signIn(user.id)
  signedOut.delete(useSample())
}

export function signOut(): void {
  signedOut.add(useSample())
}
export const isSignedOut = (): boolean => signedOut.has(useSample())

/** The workspace of these visits is deleted, until they start over: Back leads to nothing that is gone. */
const deleted = new WeakSet<object>()
export const markDeleted = (): void => void deleted.add(useSample())

/** Signed out, every view leads to the sign-in and from there back to itself. */
export const signedInOnly: NavigationGuard = (to) => {
  if (deleted.has(useSample())) return { name: 'deleted' }
  return !isSignedOut() || { name: 'auth.login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } }
}
