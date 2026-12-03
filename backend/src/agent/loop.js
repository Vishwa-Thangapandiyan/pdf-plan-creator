// The agent loop (issue #5), written by hand so every step is visible (docs/adr/0001).
//
//   1. Send the model the page (picture + room labels), the instruction and the tools.
//   2. If it asks for tools, run each one and send back what happened.
//   3. Repeat until it answers in plain words, asks the person a question, or hits the turn limit.
//
// The model never changes the plan. Each place_icon becomes a *suggested* icon that the person
// accepts or rejects in the editor.

import { ICON_TYPES } from '../icon-types.js'
import { tools } from './tools.js'
import { checkPlacement } from './validate.js'

export const TURN_LIMIT = 5 // model calls per instruction; a confused model can't loop forever

// The standing instructions, sent first on every run.
export const SYSTEM_PROMPT = [
  'You suggest icons on a home floor plan for the person editing it.',
  `The icon types are: ${ICON_TYPES.join(', ')}.`,
  'A position is the icon’s centre in percent (0–100) of the page’s width and height, from the',
  'top-left corner: the same unit as the text positions you are given. Never use pixels.',
  'Call place_icon once for each icon the instruction asks for, inside the room it names.',
  'Place only what the instruction asks for.',
  'If you cannot place an icon with confidence, call ask_user instead of guessing.',
  'When every icon is placed, reply with one short sentence saying what you placed.',
].join(' ')

// Runs one instruction on one page. `chat` is the model (src/model/chat.js); the page comes
// from readPage (src/pages/read-page.js). Returns:
//   suggestions: [{ icon_type, page_number, position_x, position_y, room }]
//   question:    what the model asked the person, or null
//   reply:       the model's closing sentence, or null
//   stoppedAtLimit: true if it was still calling tools when the turn limit came
export async function runAgent({
  chat,
  image,
  labels,
  pageNumber,
  instruction,
  turnLimit = TURN_LIMIT,
}) {
  // The conversation so far. It grows every turn: the model's request, then our answers.
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        { type: 'text', text: describePage(labels, pageNumber, instruction) },
        { type: 'image_url', image_url: { url: image } },
      ],
    },
  ]
  const suggestions = []

  for (let turn = 1; turn <= turnLimit; turn++) {
    const { message } = await chat({ messages, tools, temperature: 0 })
    const calls = message.tool_calls ?? []

    // Keep the model's own turn in the conversation (without its private reasoning), so the
    // next call can see what it asked for.
    messages.push({
      role: 'assistant',
      content: message.content ?? '',
      ...(calls.length > 0 && { tool_calls: calls }),
    })

    // No tool calls: the model has finished and answered in words.
    if (calls.length === 0) {
      const reply = message.content?.trim() || null
      return { suggestions, question: null, reply, stoppedAtLimit: false }
    }

    // Run every tool it asked for, and answer each one by its id.
    let question = null
    for (const call of calls) {
      const outcome = runTool(call, { pageNumber, labels })
      if (outcome.icon) suggestions.push(outcome.icon)
      if (outcome.question) question = outcome.question
      messages.push({ role: 'tool', tool_call_id: call.id, content: outcome.result })
    }

    // A question ends the run: the person answers it with their next instruction.
    if (question) return { suggestions, question, reply: null, stoppedAtLimit: false }
  }

  return { suggestions, question: null, reply: null, stoppedAtLimit: true }
}

// Does what one tool call asks, and says what happened in a sentence for the model.
// Returns { result, icon? , question? }.
export function runTool(call, { pageNumber, labels = [] }) {
  const name = call.function?.name
  let args
  try {
    // The inputs arrive as a string of JSON, and a model can send broken JSON.
    args = JSON.parse(call.function?.arguments || '{}')
  } catch {
    return { result: `Error: the inputs for ${name} weren’t valid JSON. Send them again.` }
  }

  if (name === 'place_icon') {
    // The harness: every placement is checked before it becomes a suggestion (validate.js).
    const { icon, error } = checkPlacement(args, { pageNumber, labels })
    if (error) return { result: `Error: ${error}` }
    return {
      icon,
      result: `Suggested ${icon.icon_type} in ${icon.room} at ${icon.position_x}, ${icon.position_y}.`,
    }
  }

  if (name === 'ask_user') {
    const question = typeof args.question === 'string' ? args.question.trim() : ''
    if (!question) return { result: 'Error: ask_user needs a question. Send it again.' }
    return { question, result: 'The question was shown to the person.' }
  }

  return { result: `Error: there’s no tool called ${name}. Use place_icon or ask_user.` }
}

// The words that go with the picture: which page, the text printed on it with positions,
// and the person's instruction.
export function describePage(labels, pageNumber, instruction) {
  const text =
    labels.length > 0
      ? `Text printed on the page, with the centre of each as x, y in percent: ${labels
          .map(({ text, x, y }) => `${text} at ${x}, ${y}`)
          .join('; ')}.`
      : 'No text could be read on this page (it may be a scan), so use the picture alone.'
  return `Page ${pageNumber} of a floor plan, shown in the picture. ${text}\nInstruction: ${instruction}`
}
