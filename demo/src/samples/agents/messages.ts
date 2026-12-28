// Every text the application says itself, by area; what an agent wrote is data. One file per area in
// messages/, each with both languages side by side.
import { answers } from './messages/answers'
import { chat } from './messages/chat'
import { desk } from './messages/desk'
import { fleet } from './messages/fleet'
import { frame } from './messages/frame'
import { run } from './messages/run'
import { trace } from './messages/trace'

export const messages = {
  en: { agents: { ...frame.en, ...answers.en, chat: chat.en, desk: desk.en, fleet: fleet.en, run: run.en, trace: trace.en } },
  de: { agents: { ...frame.de, ...answers.de, chat: chat.de, desk: desk.de, fleet: fleet.de, run: run.de, trace: trace.de } },
}
