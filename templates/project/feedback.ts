// Feedback from the people who use this application. It is on in every project from the first day, and is
// switched off only when somebody asks for that: here, and nowhere else. main.ts, App.vue and router.ts read it.
export const feedback = Object.freeze<{ users: boolean }>({
  /** "Send feedback" in the menu of the account, and the page where what was sent is read and worked through. */
  users: true,
})
