// What a DecisionCard asks and what comes back.

export interface DecisionValue {
  label: string
  /** Exactly what will be done, formatted for a reader; its own line breaks stay. */
  value: string
  /** What it is now, when the answer changes it. */
  was?: string | undefined
  /** The one it is about: larger than the others. */
  lead?: boolean | undefined
}

/** One of several answers, where yes and no are not enough. */
export interface DecisionChoice {
  key: string
  label: string
  /** What follows from it. */
  description?: string | undefined
}

export interface DecisionPerson { name: string; src?: string | undefined }

export type DecisionStatus = 'open' | 'approved' | 'declined' | 'expired' | 'withdrawn'

/** The answer as it goes out. */
export interface Decision {
  approved: boolean
  /** Why not. */
  reason?: string | undefined
  /** The key of the chosen answer. */
  choice?: string | undefined
}

/** The answer as it stands on the card. */
export interface DecisionAnswer {
  by?: string | undefined
  /** ISO time. */
  at?: string | undefined
  reason?: string | undefined
  choice?: string | undefined
}
