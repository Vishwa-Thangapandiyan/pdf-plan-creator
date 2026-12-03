import { describe, it, expect, vi } from 'vitest'
import { createChat } from '../src/model/chat.js'
import { loadConfig } from '../src/config.js'

// No network here: every test hands createChat a fake fetch and checks what it was sent.
const NIM = {
  provider: 'nim',
  baseUrl: 'https://integrate.api.nvidia.com/v1',
  modelId: 'nvidia/test-model',
  apiKey: 'nvapi-test',
}
const OLLAMA = {
  provider: 'ollama',
  baseUrl: 'http://localhost:11434/v1/',
  modelId: 'qwen3-vl:4b',
  apiKey: '',
}
const messages = [{ role: 'user', content: 'Hello' }]

const answering = (status, body) =>
  vi.fn(async () => ({ ok: status < 400, status, json: async () => body }))
const replyWith = (message, finish_reason = 'stop') => ({
  choices: [{ message, finish_reason }],
  usage: { prompt_tokens: 5, completion_tokens: 3 },
})

describe('createChat', () => {
  it('sends the model, messages and tools to NIM with the key, and returns the reply', async () => {
    const toolCall = {
      role: 'assistant',
      content: '',
      tool_calls: [{ id: 'c1', type: 'function', function: { name: 'ask_user', arguments: '{}' } }],
    }
    const fetchImpl = answering(200, replyWith(toolCall, 'tool_calls'))
    const tools = [{ type: 'function', function: { name: 'ask_user', parameters: {} } }]

    const result = await createChat(NIM, { fetchImpl })({ messages, tools, temperature: 0 })

    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://integrate.api.nvidia.com/v1/chat/completions')
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer nvapi-test')
    expect(JSON.parse(options.body)).toEqual({
      model: 'nvidia/test-model',
      messages,
      tools,
      max_tokens: 2048,
      temperature: 0,
    })
    expect(result).toEqual({
      message: toolCall,
      finishReason: 'tool_calls',
      usage: { prompt_tokens: 5, completion_tokens: 3 },
    })
  })

  it('leaves out tools and temperature when not given', async () => {
    const fetchImpl = answering(200, replyWith({ role: 'assistant', content: 'Hi' }))
    await createChat(NIM, { fetchImpl })({ messages, tools: [], maxTokens: 100 })
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({
      model: 'nvidia/test-model',
      messages,
      max_tokens: 100,
    })
  })

  it('talks to Ollama without a key, and a trailing slash in the address is fine', async () => {
    const fetchImpl = answering(200, replyWith({ role: 'assistant', content: 'Hi' }))
    const { message } = await createChat(OLLAMA, { fetchImpl })({ messages })
    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toBe('http://localhost:11434/v1/chat/completions')
    expect(options.headers.Authorization).toBeUndefined()
    expect(message.content).toBe('Hi')
  })

  it('says how to set up the key when NIM has none, without calling out', async () => {
    const fetchImpl = vi.fn()
    const chat = createChat({ ...NIM, apiKey: '' }, { fetchImpl })
    await expect(chat({ messages })).rejects.toMatchObject({
      status: 503,
      message: expect.stringMatching(/add your NVIDIA key to \.env as NVIDIA_API_KEY/),
    })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it.each([
    [401, 502, /refused the key.*build\.nvidia\.com\/settings\/api-keys/],
    [403, 502, /refused the key/],
    [404, 502, /nvidia\/test-model isn’t available\. Set MODEL_ID/],
    [410, 502, /isn’t available/],
    [429, 503, /limit was reached.*Wait a minute/],
    [529, 503, /busy or failed \(HTTP 529\)/],
    [500, 503, /busy or failed \(HTTP 500\)/],
    [400, 502, /couldn’t take this request \(HTTP 400\)\. Try a shorter instruction.*MODEL_ID/],
    [413, 502, /couldn’t take this request \(HTTP 413\)/],
  ])('turns HTTP %i into a %i with a sentence that says what to do', async (status, ours, text) => {
    const chat = createChat(NIM, { fetchImpl: answering(status, { detail: 'nope' }) })
    await expect(chat({ messages })).rejects.toMatchObject({ status: ours, message: text })
  })

  it('names Ollama’s settings, not NVIDIA’s, when Ollama refuses', async () => {
    const refusing = (status) => createChat(OLLAMA, { fetchImpl: answering(status, {}) })
    await expect(refusing(401)({ messages })).rejects.toMatchObject({
      message: 'Ollama refused the request (HTTP 401). Check OLLAMA_BASE_URL in .env.',
    })
    await expect(refusing(404)({ messages })).rejects.toMatchObject({
      message: expect.stringMatching(/Set OLLAMA_MODEL_ID in \.env/),
    })
  })

  it('stops when the caller’s signal aborts (Stop in the browser)', async () => {
    const hanging = vi.fn(
      (url, { signal }) =>
        new Promise((resolve, reject) =>
          signal.addEventListener('abort', () => reject(signal.reason)),
        ),
    )
    const stop = new AbortController()
    const asking = createChat(NIM, { fetchImpl: hanging })({ messages, signal: stop.signal })
    stop.abort()
    await expect(asking).rejects.toMatchObject({ status: 499, message: 'Stopped.' })
  })

  it('never puts the key in an error message', async () => {
    const chat = createChat(NIM, { fetchImpl: answering(401, { detail: 'bad key nvapi-test' }) })
    await expect(chat({ messages })).rejects.not.toThrow(/nvapi-test/)
  })

  it('reports a reply it cannot read', async () => {
    const chat = createChat(NIM, { fetchImpl: answering(200, { choices: [] }) })
    await expect(chat({ messages })).rejects.toMatchObject({
      status: 502,
      message: 'The model sent a reply we couldn’t read. Try again.',
    })
  })

  it('reports a service that cannot be reached, naming Ollama when that is the provider', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('fetch failed')
    })
    await expect(createChat(NIM, { fetchImpl: offline })({ messages })).rejects.toMatchObject({
      status: 503,
      message: expect.stringMatching(/reach the model service at integrate\.api\.nvidia\.com/),
    })
    await expect(createChat(OLLAMA, { fetchImpl: offline })({ messages })).rejects.toMatchObject({
      status: 503,
      message: expect.stringMatching(
        /reach Ollama at localhost:11434\. Start it with `ollama serve`/,
      ),
    })
  })

  it('gives up after the time limit', async () => {
    // A fetch that only ends when the timeout signal fires, the way the real one does.
    const hanging = vi.fn(
      (url, { signal }) =>
        new Promise((resolve, reject) =>
          signal.addEventListener('abort', () => reject(signal.reason)),
        ),
    )
    const chat = createChat(NIM, { fetchImpl: hanging, timeoutMs: 20 })
    await expect(chat({ messages })).rejects.toMatchObject({
      status: 504,
      message: 'The model didn’t answer within 0.02 seconds. Try again.',
    })
  })
})

describe('loadConfig: the model settings', () => {
  const base = { DATABASE_URL: 'postgres://x' }

  it('defaults to NVIDIA NIM with the default model, and no key is not an error', () => {
    expect(loadConfig(base).model).toEqual({
      provider: 'nim',
      baseUrl: 'https://integrate.api.nvidia.com/v1',
      modelId: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
      apiKey: '',
    })
  })

  it('reads the NIM settings from .env', () => {
    const env = { ...base, MODEL_ID: 'stepfun-ai/step-5-preview', NVIDIA_API_KEY: 'nvapi-x' }
    expect(loadConfig(env).model).toMatchObject({
      modelId: 'stepfun-ai/step-5-preview',
      apiKey: 'nvapi-x',
    })
  })

  it('switches to Ollama with MODEL_PROVIDER, using the Ollama model and no key', () => {
    const env = { ...base, MODEL_PROVIDER: 'ollama', NVIDIA_API_KEY: 'nvapi-x' }
    expect(loadConfig(env).model).toEqual({
      provider: 'ollama',
      baseUrl: 'http://localhost:11434/v1',
      modelId: 'qwen3-vl:4b',
      apiKey: '',
    })
  })

  it('refuses an unknown provider at start-up', () => {
    expect(() => loadConfig({ ...base, MODEL_PROVIDER: 'openai' })).toThrow(
      'MODEL_PROVIDER must be "nim" or "ollama" (it is "openai").',
    )
  })
})
