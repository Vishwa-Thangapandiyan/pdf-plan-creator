// Try your tools (issue #4) on the real model: one call, with page 1 of the sample plan, its
// labels and an instruction. Prints what the model sent back, so you can see whether it asked
// for one of your tools, and with which arguments. Nothing is run or saved.
//
//   cd backend
//   node --env-file=../.env scripts/try-tools.mjs "put a fire extinguisher in the kitchen"
//
// It imports `tools` from src/agent/tools.js, the file you write.

import { readFileSync } from 'node:fs'
import { loadConfig } from '../src/config.js'
import { createChat } from '../src/model/chat.js'
import { readPage } from '../src/pages/read-page.js'

const instruction = process.argv[2] || 'put a fire extinguisher in the kitchen'

let tools
try {
  ;({ tools } = await import('../src/agent/tools.js'))
} catch (err) {
  console.error(
    err.code === 'ERR_MODULE_NOT_FOUND'
      ? 'There’s no src/agent/tools.js yet. Create it and export `tools` (issue #4).'
      : `src/agent/tools.js didn’t load: ${err.message}`,
  )
  process.exit(1)
}
if (!Array.isArray(tools)) {
  console.error('src/agent/tools.js must export `tools` as a list (an array).')
  process.exit(1)
}

const pdf = readFileSync(new URL('../../samples/2bhk-sample.pdf', import.meta.url))
const { image, labels } = await readPage(pdf, 1)
const labelList = labels.map(({ text, x, y }) => `${text} at ${x}, ${y}`).join('; ')

const chat = createChat(loadConfig().model)
const messages = [
  {
    role: 'user',
    content: [
      {
        type: 'text',
        text: `Page 1 of a floor plan. Text on the page, as centre x, y in percent: ${labelList}. Instruction: ${instruction}`,
      },
      { type: 'image_url', image_url: { url: image } },
    ],
  },
]

console.log(`Instruction: ${instruction}\nSending ${tools.length} tool(s)…\n`)
try {
  const { message, finishReason } = await chat({ messages, tools, temperature: 0 })
  console.log('finishReason:', finishReason)
  console.log('message:', JSON.stringify(message, null, 2))
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
