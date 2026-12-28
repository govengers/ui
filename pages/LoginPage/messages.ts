// Every string the auth screens show (D21), mounted by LoginPage.vue under auth. `app` is the name of
// the application where the page gets no `name`.
export const messages = {
  en: {
    auth: {
      app: 'Your app',
      imprint: 'Imprint',
      version: 'Version {version}',
      login: {
        heading: 'Sign in to {app}',
        next: 'After that you go on to {page}.',
        ended: 'You were signed out. Sign in again to go on where you were.',
        endedNext: 'You were signed out. Sign in again to go on to {page}.',
      },
      loggedOut: {
        title: 'You are signed out',
        text: 'Close the window if others use this computer.',
        again: 'Sign in again',
      },
      forgotPassword: {
        title: 'Forgot your password?',
        text: 'We send you a link that sets a new one.',
        email: 'Email address',
        send: 'Send the link',
        back: 'Back to sign-in',
        sentTitle: 'Look into your inbox',
        sent: 'If {email} has an account here, a link is on its way.',
        again: 'Nothing came? Send it again',
      },
      changePassword: {
        title: 'Change your password',
        currentPassword: 'Current password',
        newPassword: 'New password',
        newPasswordHint: 'At least 12 characters. A few words in a row are easy to keep in mind.',
        submit: 'Change password',
        changed: 'Password changed',
        changedText: 'From now on you sign in with the new one.',
        goOn: 'Continue',
      },
    },
  },
  de: {
    auth: {
      app: 'Deine App',
      imprint: 'Impressum',
      version: 'Version {version}',
      login: {
        heading: 'Bei {app} anmelden',
        next: 'Danach geht es weiter zu: {page}.',
        ended: 'Du wurdest abgemeldet. Nach der Anmeldung machst du dort weiter, wo du warst.',
        endedNext: 'Du wurdest abgemeldet. Nach der Anmeldung geht es weiter zu: {page}.',
      },
      loggedOut: {
        title: 'Du bist abgemeldet',
        text: 'Schließ das Fenster, wenn andere diesen Computer benutzen.',
        again: 'Erneut anmelden',
      },
      forgotPassword: {
        title: 'Passwort vergessen?',
        text: 'Wir schicken dir einen Link, mit dem du ein neues festlegst.',
        email: 'E-Mail-Adresse',
        send: 'Link schicken',
        back: 'Zurück zur Anmeldung',
        sentTitle: 'Schau in dein Postfach',
        sent: 'Wenn {email} hier ein Konto hat, ist der Link unterwegs.',
        again: 'Nichts angekommen? Noch einmal schicken',
      },
      changePassword: {
        title: 'Passwort ändern',
        currentPassword: 'Aktuelles Passwort',
        newPassword: 'Neues Passwort',
        newPasswordHint: 'Mindestens 12 Zeichen. Ein paar Wörter hintereinander merkt man sich leicht.',
        submit: 'Passwort ändern',
        changed: 'Passwort geändert',
        changedText: 'Ab jetzt meldest du dich mit dem neuen an.',
        goOn: 'Weiter',
      },
    },
  },
}
