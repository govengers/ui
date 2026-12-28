import type { IconName } from '../Icon/icons'

/** Somebody in a group: what Avatar needs, and what the list says about them. */
export interface AvatarPerson {
  /** The key, where two may have the same name. */
  id?: string | undefined
  name: string
  src?: string | undefined
  kind?: 'person' | 'company' | 'agent' | undefined
  icon?: IconName | undefined
  status?: 'online' | 'offline' | 'busy' | 'none' | undefined
  /** A role, a mail address. */
  detail?: string | undefined
}

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg'

/** Who gets a disc when `max` fit, the one with the number among them: "+1" never comes, for it takes the place of the one it hides. */
export function firstOf(people: readonly AvatarPerson[], max: number): readonly AvatarPerson[] {
  const room = Math.max(2, Math.floor(max))
  return people.length <= room ? people : people.slice(0, room - 1)
}
