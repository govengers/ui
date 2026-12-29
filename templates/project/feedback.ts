// Feedback on this application, by the people who use it and by those who build it. Both are on in every project from
// the first day, and one is switched off only when somebody asks for that: here, and nowhere else. main.ts, App.vue and
// router.ts read it.
import type { Open } from './ui/stage'

export const feedback = Object.freeze<{ users: boolean; commentary: Open }>({
  /** "Send feedback" in the menu of the account, and the page where what was sent is read and worked through. */
  users: true,
  /**
   * Developers speak while they use the application, and their agent works it off (ui/blocks/Commentary). `dev`: on
   * development systems. `admins`: there, and in production for administrators. `false`: nowhere.
   */
  commentary: 'dev',
})
