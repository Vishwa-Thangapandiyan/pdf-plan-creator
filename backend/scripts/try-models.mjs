// Quick check of NVIDIA NIM models for the agent (issue #1, ADR 0003): can each one read a plan
// image and answer with a tool call? Run it again when a model is retired or a new one appears.
//
//   cd backend
//   pdftoppm -f 1 -l 1 -png -r 60 ../samples/2bhk-sample.pdf /tmp/page   # makes /tmp/page-1.png
//   node --env-file=../.env scripts/try-models.mjs /tmp/page-1.png [--labels] <model id> ...
//
// --labels adds the sample's room labels (centres in percent, read from its PDF text) to the
// prompt, to see what grounding changes. Prints one line per call; never prints the key.

import { readFileSync } from 'node:fs'

const URL = `${process.env.NIM_BASE_URL || 'https://integrate.api.nvidia.com/v1'}/chat/completions`
const SAMPLE_LABELS =
  'Balcony 59.5, 7.3; Toilet 34.5, 20.4; Bedroom 1 17.2, 26.1; Bedroom 2 58.3, 26.1; ' +
  'Pooja 36.3, 35.5; Kitchen 63.6, 58.1; Car parking 14.8, 60.8; Living / Dining 39.3, 60.8; ' +
  'Utility 63.6, 77.2'

const ICON_TYPES = ['kitchen_stove', 'parking', 'sofa', 'tv', 'fire_extinguisher', 'first_aid']
const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'place_icon',
      description:
        'Place one icon on the plan. x and y are the icon centre in percent (0-100) of the page width and height, from the top-left.',
      parameters: {
        type: 'object',
        properties: {
          icon_type: { type: 'string', enum: ICON_TYPES },
          page: { type: 'integer' },
          x: { type: 'number' },
          y: { type: 'number' },
        },
        required: ['icon_type', 'page', 'x', 'y'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ask_user',
      description: 'Ask the user a question when the instruction cannot be done.',
      parameters: {
        type: 'object',
        properties: { question: { type: 'string' } },
        required: ['question'],
      },
    },
  },
]

const args = process.argv.slice(2)
const imagePath = args.shift()
const withLabels = args[0] === '--labels' && args.shift()
if (!imagePath || args.length === 0 || !process.env.NVIDIA_API_KEY) {
  console.error(
    'Usage: node --env-file=../.env scripts/try-models.mjs <page.png> [--labels] <model id> ...',
  )
  process.exit(1)
}
const image = `data:image/png;base64,${readFileSync(imagePath).toString('base64')}`

const messagesFor = (instruction) => [
  {
    role: 'user',
    content: [
      {
        type: 'text',
        text:
          'This is page 1 of a floor plan. ' +
          (withLabels
            ? `Room labels on this page, as centre x, y in percent: ${SAMPLE_LABELS}. `
            : '') +
          `Instruction: ${instruction}. Use the tools.`,
      },
      { type: 'image_url', image_url: { url: image } },
    ],
  },
]

async function call(model, messages) {
  const start = Date.now()
  const res = await fetch(URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.NVIDIA_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model, messages, tools: TOOLS, max_tokens: 2048, temperature: 0 }),
  })
  const body = await res.json().catch(() => null)
  const secs = ((Date.now() - start) / 1000).toFixed(1)
  if (!res.ok) return `HTTP ${res.status} in ${secs}s: ${JSON.stringify(body).slice(0, 160)}`
  const choice = body.choices[0]
  const calls = (choice.message.tool_calls ?? []).map(
    (t) => `${t.function.name}(${t.function.arguments})`,
  )
  return `${secs}s, finish_reason ${choice.finish_reason}: ${calls.join(' ') || choice.message.content}`
}

for (const model of args) {
  console.log(`\n${model}`)
  console.log(
    '  kitchen extinguisher →',
    await call(model, messagesFor('put a fire extinguisher in the kitchen')),
  )
  console.log('  TV in the gym        →', await call(model, messagesFor('put a TV in the gym')))
}
