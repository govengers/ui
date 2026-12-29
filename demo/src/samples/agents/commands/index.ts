// Every command by its name, which is also the `data-action` of the control that calls it.
import * as agent from './agent'
import * as chat from './chat'
import * as desk from './desk'
import * as fleet from './fleet'
import * as run from './run'
import * as test from './test'

export const commands = {
  setRefundLine: desk.setRefundLine, callSupplier: desk.callSupplier, decideRequest: desk.decideRequest,
  steerRun: run.steerRun, takeBackMessage: run.takeBackMessage, stopRun: run.stopRun, continueRun: run.continueRun, discardChanges: run.discardChanges, retryFrom: run.retryFrom, editPlan: run.editPlan, startTask: run.startTask,
  runNow: fleet.runNow, skipOnce: fleet.skipOnce, moveRun: fleet.moveRun, updateSchedule: fleet.updateSchedule, pauseFleet: fleet.pauseFleet, resumeFleet: fleet.resumeFleet,
  sendMessage: chat.sendMessage, startThread: chat.startThread, askRun: chat.askRun, cancelAnswer: chat.cancelAnswer, retryAnswer: chat.retryAnswer, editMessage: chat.editMessage, chooseTry: chat.chooseTry, rateAnswer: chat.rateAnswer,
  readThread: chat.readThread, renameThread: chat.renameThread, deleteThread: chat.deleteThread, reviseDocument: chat.reviseDocument, takeVersion: chat.takeVersion, keepAnswer: chat.keepAnswer, requestSend: chat.requestSend,
  createAgent: agent.createAgent, editDraft: agent.editDraft, setTool: agent.setTool, discardDraft: agent.discardDraft, restoreVersion: agent.restoreVersion, publishDraft: agent.publishDraft, setBudget: agent.setBudget, setLimit: agent.setLimit, pauseAgent: agent.pauseAgent,
  runTest: test.runTest, stopTest: test.stopTest, addSuggestion: test.addSuggestion, correctCase: test.correctCase, leaveOutCase: test.leaveOutCase, keepAsCase: test.keepAsCase, keepQuestion: test.keepQuestion,
} as const
export type CommandName = keyof typeof commands
export type InputOf<Name extends CommandName> = Parameters<(typeof commands)[Name]>[1]
export { perform, type Performed, type Refusal, type Said, type TakeBack } from './command'
