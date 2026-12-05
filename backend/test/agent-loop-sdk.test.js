import { describe, it, expect } from 'vitest'
import { createSdkClient, runAgentWithSdk } from '../src/agent/loop-sdk.js'
import { TURN_LIMIT } from '../src/agent/loop.js'

// The scenarios of agent-loop.test.js, run through the SDK's tool runner. The SDK makes its own
// HTTP requests, so the fake model sits one level lower: a fetch that answers with the
// scripted replies in order, and remembers each request body.
function scriptedServer(...replies) {
  const sent = []
  const fetch = async (url, init) => {
    sent.push(JSON.parse(init.body))
    const message = replies[Math.min(sent.length - 1, replies.length - 1)]
    const completion = {
      id: `cmpl-${sent.length}`,
      object: 'chat.completion',
      created: 0,
      model: 'test-model',
      choices: [{ index: 0, message, finish_reason: message.tool_calls ? 'tool_calls' : 'stop' }],
    }
    return new Response(JSON.stringify(completion), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  const client = createSdkClient(
    { baseUrl: 'https://nim.test/v1', apiKey: 'nvapi-test' },
    { fetch, maxRetries: 0 },
  )
  return { client, sent }
}

let nextId = 0
const call = (name, args) => ({
  id: `call-${++nextId}`,
  type: 'function',
  function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) },
})
const asks = (...calls) => ({ role: 'assistant', content: null, tool_calls: calls })
const says = (content) => ({ role: 'assistant', content })

const kitchen = { icon_type: 'fire_extinguisher', page: 1, room: 'KITCHEN', x: 65, y: 60 }
const page = {
  modelId: 'test-model',
  image: 'data:image/png;base64,AAAA',
  labels: [
    { text: 'KITCHEN', x: 63.7, y: 58.1 },
    { text: 'LIVING / DINING', x: 39.3, y: 60.8 },
  ],
  pageNumber: 1,
  instruction: 'put a fire extinguisher in the kitchen',
}

describe('runAgentWithSdk (the SDK’s tool runner)', () => {
  it('runs one tool call, sends the result back, and stops when the model answers in words', async () => {
    const placing = call('place_icon', kitchen)
    const { client, sent } = scriptedServer(asks(placing), says('Placed a fire extinguisher.'))

    const result = await runAgentWithSdk({ client, ...page })

    expect(result).toEqual({
      suggestions: [
        {
          icon_type: 'fire_extinguisher',
          page_number: 1,
          position_x: 65,
          position_y: 60,
          room: 'KITCHEN',
          location: null,
        },
      ],
      question: null,
      reply: 'Placed a fire extinguisher.',
      stoppedAtLimit: false,
    })
    expect(sent).toHaveLength(2)
    expect(sent[0].tools.map((tool) => tool.function.name)).toEqual(['place_icon', 'ask_user'])
    expect(sent[1].messages.at(-1)).toEqual({
      role: 'tool',
      tool_call_id: placing.id,
      content: 'Suggested fire_extinguisher in KITCHEN at 65, 60.',
    })
  })

  it('stops and returns the question when the model asks the person', async () => {
    const question = 'I can’t find a gym on this page. Did you mean Bedroom 1?'
    const { client, sent } = scriptedServer(asks(call('ask_user', { question })), says('unused'))

    const result = await runAgentWithSdk({ client, ...page, instruction: 'put a TV in the gym' })

    expect(result).toEqual({ suggestions: [], question, reply: null, stoppedAtLimit: false })
    expect(sent).toHaveLength(1)
  })

  it('stops at the turn limit if the model never finishes', async () => {
    const { client, sent } = scriptedServer(asks(call('place_icon', kitchen)))
    const result = await runAgentWithSdk({ client, ...page })
    expect(sent).toHaveLength(TURN_LIMIT)
    expect(result).toMatchObject({ stoppedAtLimit: true, reply: null })
    expect(result.suggestions).toHaveLength(TURN_LIMIT)
  })

  it('runs the same checks, and the SDK answers broken JSON and unknown tools itself', async () => {
    const inPixels = call('place_icon', { ...kitchen, x: 640 })
    const broken = call('place_icon', '{"icon_type": ')
    const unknown = call('draw_wall', {})
    const { client, sent } = scriptedServer(asks(inPixels, broken, unknown), says('Sorry.'))

    const { suggestions } = await runAgentWithSdk({ client, ...page })

    expect(suggestions).toEqual([])
    const answers = sent[1].messages.filter((message) => message.role === 'tool')
    expect(answers[0].content).toMatch(/^Error: x is 640, but positions are percent/)
    expect(answers[1].content).toMatch(/JSON/) // the parser's own message, not ours
    expect(answers[2].content).toMatch(/^Invalid tool_call: "draw_wall"/) // the SDK's wording
  })
})
