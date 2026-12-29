// Why the archive said no, one sentence for each reason of world/refuse.ts. They begin with a capital
// and end with a full stop: useCommand.ts puts them where the error of a call is quoted.
import type { Reasons } from '../world/refuse'

type Sentences = Record<keyof Reasons, string>
export const refused = {
  en: {
    decided: '{document} was decided already.',
    withdrawn: '{person} withdrew {document}, {at}.',
    newerVersion: '{document} has a version {version} by now. Look at it before you answer.',
    notYours: '{document} waits for {person}, not for you.',
    running: '{document} is in approval already.',
    underApproval: '{document} is in approval and stays as it is. Withdraw the approval first.',
    alreadyFiled: '{document} was filed already, in {folder}.',
    held: '{document} is on hold: {hold}.',
    kept: '{document} must be kept until {until}.',
    contractRuns: '{document} is still running.',
    locked: 'Only the management can open {folder}.',
    folderTaken: 'There is a folder {name} here already.',
    folderNotEmpty: 'There is something in {name}, so it stays.',
    reminded: '{person} was reminded today already, {at}.',
    notDue: '{document} is not due for destruction.',
    shareEnded: 'The link to {title} has ended.',
    endsPast: 'The day has to lie in the future.',
    noEnd: 'A link needs a day on which it ends.',
  } satisfies Sentences,
  de: {
    decided: '{document} ist schon entschieden.',
    withdrawn: '{person} hat {document} zurückgezogen, {at}.',
    newerVersion: 'Von {document} gibt es inzwischen Version {version}. Sieh sie dir an, bevor du antwortest.',
    notYours: '{document} wartet auf {person}, nicht auf dich.',
    running: '{document} ist schon in Freigabe.',
    underApproval: '{document} ist in Freigabe und bleibt, wie es ist. Zieh zuerst die Freigabe zurück.',
    alreadyFiled: '{document} ist schon abgelegt, in {folder}.',
    held: '{document} hat eine Löschsperre: {hold}.',
    kept: '{document} muss bis {until} aufbewahrt werden.',
    contractRuns: '{document} läuft noch.',
    locked: 'Nur die Geschäftsführung kann {folder} öffnen.',
    folderTaken: 'Einen Ordner {name} gibt es hier schon.',
    folderNotEmpty: 'In {name} liegt noch etwas, der Ordner bleibt.',
    reminded: '{person} wurde heute schon erinnert, {at}.',
    notDue: '{document} ist nicht zur Vernichtung fällig.',
    shareEnded: 'Der Link zu {title} ist abgelaufen.',
    endsPast: 'Der Tag muss in der Zukunft liegen.',
    noEnd: 'Ein Link braucht einen Tag, an dem er endet.',
  } satisfies Sentences,
}
