// The same agent, run by the OpenAI SDK's tool runner instead of our own loop (issue #7).
// Kept for comparison only: the app uses runAgent() in loop.js. docs/learn/12-agent-code.md §4
// compares the two.
//
// The SDK's `runTools()` is the loop from loop.js, written for us: it calls the model, runs
// the function attached to each tool, sends the results back, and repeats until the model
// stops calling tools or `maxChatCompletions` is reached. NVIDIA NIM speaks the same API as
// OpenAI, so the SDK only needs NIM's address and key.

import OpenAI from 'openai'
import { askUser, placeIcon } from './tools.js'
import {
  AGENT_MAX_TOKENS,
  SYSTEM_PROMPT,
  TURN_LIMIT,
  describePage,
  placedSentence,
} from './loop.js'
import { checkPlacement } from './validate.js'

// An SDK client for the model in .env (config.model, as for createChat).
export function createSdkClient({ baseUrl, apiKey }, options = {}) {
  return new OpenAI({ baseURL: baseUrl, apiKey: apiKey || 'none', ...options })
}

// Like runAgent(), but `client` is an SDK client instead of `chat`, and it works on the page on
// screen only. It has no look_at_page: the runner sends each tool's answer back as text, and a
// tool's answer can't carry a picture, so showing another page needs our own loop (loop.js).
export async function runAgentWithSdk({
  client,
  modelId,
  image,
  labels,
  pageNumber,
  pageCount = pageNumber, // only for the "no such page" check
  instruction,
  turnLimit = TURN_LIMIT,
}) {
  const suggestions = []
  let question = null

  // Our tools, each with the function the runner calls. The descriptions are the same objects.
  const runnable = [
    withFunction(placeIcon, (args) => {
      const seen = new Map([[pageNumber, labels]])
      const { icon, error } = checkPlacement(args, { seen, pageCount, canLook: false })
      if (error) return `Error: ${error}`
      suggestions.push(icon)
      return placedSentence(icon)
    }),
    withFunction(askUser, (args, runner) => {
      const asked = typeof args.question === 'string' ? args.question.trim() : ''
      if (!asked) return 'Error: ask_user needs a question. Send it again.'
      question = asked
      runner.abort() // the only way to stop the runner early: it then throws an abort error
      return 'The question was shown to the person.'
    }),
  ]

  const runner = client.chat.completions.runTools(
    {
      model: modelId,
      temperature: 0,
      max_tokens: AGENT_MAX_TOKENS, // the same room to reason as runAgent()
      tools: runnable,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: describePage(labels, pageNumber, instruction) },
            { type: 'image_url', image_url: { url: image } },
          ],
        },
      ],
    },
    { maxChatCompletions: turnLimit },
  )

  try {
    await runner.done()
  } catch (err) {
    if (!(question && err instanceof OpenAI.APIUserAbortError)) throw err
    return { suggestions, question, reply: null, stoppedAtLimit: false }
  }

  // The runner ends quietly at its limit, so we look at the last reply to tell the two apart.
  const last = runner.allChatCompletions().at(-1)?.choices[0]?.message
  const stoppedAtLimit = Boolean(last?.tool_calls?.length)
  const reply = stoppedAtLimit ? null : last?.content?.trim() || null
  return { suggestions, question: null, reply, stoppedAtLimit }
}

// Adds the runner's `function` (and a JSON parser) to one of our tool descriptions.
function withFunction(tool, fn) {
  return { type: 'function', function: { ...tool.function, parse: JSON.parse, function: fn } }
}
