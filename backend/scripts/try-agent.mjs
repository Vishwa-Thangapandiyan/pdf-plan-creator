// Run the whole agent loop on the real model, with a page of the sample plan, and print each
// turn. Nothing is saved.
//
//   cd backend
//   node --env-file=../.env scripts/try-agent.mjs "put a sofa and a TV in the living room" [page]

import { readFileSync } from 'node:fs'
import { loadConfig } from '../src/config.js'
import { createChat } from '../src/model/chat.js'
import { readPage } from '../src/pages/read-page.js'
import { runAgent } from '../src/agent/loop.js'

const instruction = process.argv[2] || 'put a fire extinguisher in the kitchen'
const pageNumber = Number(process.argv[3] || 1)

const pdf = readFileSync(new URL('../../samples/2bhk-sample.pdf', import.meta.url))
const { image, labels } = await readPage(pdf, pageNumber)

// Wrap the real model so each turn is printed as it happens.
const model = createChat(loadConfig().model)
let turn = 0
async function chat(request) {
  const started = Date.now()
  const answer = await model(request)
  const calls = answer.message.tool_calls ?? []
  const asked = calls.map((c) => `${c.function.name} ${c.function.arguments}`).join('\n    ')
  console.log(`Turn ${++turn} (${((Date.now() - started) / 1000).toFixed(1)}s):`)
  console.log(`    ${asked || `says: ${answer.message.content}`}`)
  return answer
}

console.log(`Instruction: ${instruction} (page ${pageNumber})\n`)
try {
  const result = await runAgent({ chat, image, labels, pageNumber, instruction })
  console.log('\nResult:', JSON.stringify(result, null, 2))
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
