// Every text the application says itself, by area; what an agent wrote is data. One file per area in
// messages/, each with both languages side by side.
import { agent } from './messages/agent'
import { answers } from './messages/answers'
import { chat } from './messages/chat'
import { costs } from './messages/costs'
import { desk } from './messages/desk'
import { fleet } from './messages/fleet'
import { frame } from './messages/frame'
import { run } from './messages/run'
import { test } from './messages/test'
import { trace } from './messages/trace'

export const messages = {
  en: { agents: { ...frame.en, ...answers.en, agent: agent.en, chat: chat.en, costs: costs.en, desk: desk.en, fleet: fleet.en, run: run.en, test: test.en, trace: trace.en } },
  de: { agents: { ...frame.de, ...answers.de, agent: agent.de, chat: chat.de, costs: costs.de, desk: desk.de, fleet: fleet.de, run: run.de, test: test.de, trace: trace.de } },
}
