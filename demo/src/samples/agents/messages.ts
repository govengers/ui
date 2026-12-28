// Every text the application says itself, by area; what an agent wrote is data. One file per area in
// messages/, each with both languages side by side.
import { answers } from './messages/answers'
import { desk } from './messages/desk'
import { frame } from './messages/frame'
import { run } from './messages/run'

export const messages = {
  en: { agents: { ...frame.en, ...answers.en, desk: desk.en, run: run.en } },
  de: { agents: { ...frame.de, ...answers.de, desk: desk.de, run: run.de } },
}
