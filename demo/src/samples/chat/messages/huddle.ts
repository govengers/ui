// The words of a talk, of its bar, and of the first message to somebody.
const en = {
  huddle: 'Huddle', start: 'Huddle', go: 'Huddle, open it', title: 'Huddle with {name}', titleRoom: 'Huddle in {name}', calling: 'Calling {name}', bar: 'Huddle with {name}',
  people: 'In the huddle', speaks: 'speaking', speaking: '{name} is speaking', youSpeak: 'You are speaking', muted: 'muted', rings: 'ringing', missed: 'did not answer', alone: 'Nobody else is here yet.',
  unanswered: '{name} did not answer', unansweredText: 'Leave a message, it is there when they come back.', leaveMessage: 'Leave a message', again: 'Call again',
  showing: '{name} shows a file', shown: '{name} shows {file}', youShow: 'You show {file}', show: 'Show a file', showOther: 'Show another file', stop: 'Stop showing', find: 'Find a file', noFile: 'No file is called that.', look: 'Show {file} large',
  letOut: 'Show {file}?', letOutText: 'So far only {place} has it. {names} is not there and sees it now, and it stays with the huddle in this conversation. | So far only {place} has it. {names} are not there and see it now, and it stays with the huddle in this conversation.', letOutRoom: 'So far only {place} has it. It stays with the huddle in {room}: {readers}.', letOutAction: 'Show it', letInAction: 'Invite', letIn: 'Invite {name}?', letInText: '{file} is being shown, and so far only {place} has it. {name} is not there and will see it.',
  notes: 'Notes', editNotes: 'Edit the notes', notesHint: 'They go into the conversation when you leave.', invite: 'Invite somebody', sample: 'Sample: no microphone in use.', lost: 'Reconnecting',
  change: 'Leave the huddle with {name}?', changeText: 'One huddle runs at a time.', changeAction: 'Leave and call {name}',
  was: 'Huddle, under a minute | Huddle, {n} minute | Huddle, {n} minutes', keyStart: 'Start or leave a huddle', keyMute: 'Mute or unmute',
}
const de: typeof en = {
  huddle: 'Huddle', start: 'Huddle', go: 'Huddle, öffnen', title: 'Huddle mit {name}', titleRoom: 'Huddle in {name}', calling: '{name} wird angerufen', bar: 'Huddle mit {name}',
  people: 'Im Huddle', speaks: 'spricht', speaking: '{name} spricht', youSpeak: 'Du sprichst', muted: 'stumm', rings: 'klingelt', missed: 'hat nicht geantwortet', alone: 'Noch ist niemand sonst da.',
  unanswered: '{name} hat nicht geantwortet', unansweredText: 'Hinterlass eine Nachricht, sie ist da, wenn jemand zurückkommt.', leaveMessage: 'Nachricht hinterlassen', again: 'Noch einmal anrufen',
  showing: '{name} zeigt eine Datei', shown: '{name} zeigt {file}', youShow: 'Du zeigst {file}', show: 'Datei zeigen', showOther: 'Andere Datei zeigen', stop: 'Nicht mehr zeigen', find: 'Datei suchen', noFile: 'So heißt keine Datei.', look: '{file} groß zeigen',
  letOut: '{file} zeigen?', letOutText: 'Bisher hat sie nur {place}. {names} ist nicht dort und sieht sie jetzt, und sie bleibt beim Huddle in dieser Unterhaltung. | Bisher hat sie nur {place}. {names} sind nicht dort und sehen sie jetzt, und sie bleibt beim Huddle in dieser Unterhaltung.', letOutRoom: 'Bisher hat sie nur {place}. Sie bleibt beim Huddle in {room}: {readers}.', letOutAction: 'Zeigen', letInAction: 'Dazuholen', letIn: '{name} dazuholen?', letInText: '{file} wird gerade gezeigt, und bisher hat sie nur {place}. {name} ist nicht dort und wird sie sehen.',
  notes: 'Notizen', editNotes: 'Notizen bearbeiten', notesHint: 'Sie kommen in die Unterhaltung, wenn du gehst.', invite: 'Jemanden dazuholen', sample: 'Beispiel: kein Mikrofon in Gebrauch.', lost: 'Verbindung wird gesucht',
  change: 'Den Huddle mit {name} verlassen?', changeText: 'Es läuft immer nur einer.', changeAction: 'Verlassen und {name} anrufen',
  was: 'Huddle, unter einer Minute | Huddle, {n} Minute | Huddle, {n} Minuten', keyStart: 'Huddle beginnen oder verlassen', keyMute: 'Stumm oder Ton an',
}
export const huddle = { en, de }
