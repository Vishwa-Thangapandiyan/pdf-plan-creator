import { HttpError } from '../http-error.js'

// The one place that talks to a model (ADR 0003). NVIDIA NIM and Ollama both speak the
// OpenAI-style chat API, so the only differences are the address, the key and the model name,
// and those come from .env (see config.js). The agent calls the function this returns and never
// needs to know which provider is behind it.
//
//   const chat = createChat(config.model)
//   const { message, finishReason, usage } = await chat({ messages, tools })
//
// `message` is the model's reply as the API sends it: { role: 'assistant', content, tool_calls? }.
// Push it onto `messages` as it is to continue the conversation. `finishReason` is 'stop' when
// it has answered, 'tool_calls' when it wants tools run, 'length' when it ran out of tokens.
// Failures throw an HttpError whose message says what to do; nothing here prints the key.

// Per model call; a run makes up to 5 (loop.js). Reasoning models think before answering,
// and a hard instruction took the default model about a minute, so it gets two.
const TWO_MINUTES = 120_000

export function createChat(settings, { fetchImpl = fetch, timeoutMs = TWO_MINUTES } = {}) {
  const { provider, baseUrl, modelId, apiKey } = settings
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`

  // `signal` (optional) stops the call early: the route passes one that aborts when the person
  // presses Stop. The timeout still applies; whichever comes first wins.
  return async function chat({ messages, tools, maxTokens = 2048, temperature, signal }) {
    if (provider === 'nim' && !apiKey) {
      throw new HttpError(
        503,
        'The agent isn’t set up: add your NVIDIA key to .env as NVIDIA_API_KEY, then restart the server.',
      )
    }

    const body = { model: modelId, messages, max_tokens: maxTokens }
    if (tools?.length) body.tools = tools
    if (temperature !== undefined) body.temperature = temperature

    let res
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey && { Authorization: `Bearer ${apiKey}` }),
        },
        body: JSON.stringify(body),
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
          : AbortSignal.timeout(timeoutMs),
      })
    } catch (err) {
      throw notAnswered(err, provider, url, timeoutMs)
    }

    const reply = await res.json().catch(() => null)
    if (!res.ok) throw refused(res.status, { provider, modelId })

    const choice = reply?.choices?.[0]
    if (!choice?.message) {
      throw new HttpError(502, 'The model sent a reply we couldn’t read. Try again.')
    }
    return { message: choice.message, finishReason: choice.finish_reason, usage: reply.usage }
  }
}

// The request never got an answer: a timeout, or the service couldn't be reached.
function notAnswered(err, provider, url, timeoutMs) {
  // Stopped on purpose; nobody is waiting for this answer (status 499: the client closed).
  if (err.name === 'AbortError') return new HttpError(499, 'Stopped.')
  if (err.name === 'TimeoutError') {
    return new HttpError(
      504,
      `The model didn’t answer within ${timeoutMs / 1000} seconds. Try again.`,
    )
  }
  const where = new URL(url).host
  return new HttpError(
    503,
    provider === 'ollama'
      ? `Couldn’t reach Ollama at ${where}. Start it with \`ollama serve\`, then try again.`
      : `Couldn’t reach the model service at ${where}. Check your internet connection, then try again.`,
  )
}

// The service answered with an error status.
function refused(status, { provider, modelId }) {
  const setting = provider === 'nim' ? 'MODEL_ID' : 'OLLAMA_MODEL_ID'
  if (status === 401 || status === 403) {
    return new HttpError(
      502,
      provider === 'nim'
        ? 'NVIDIA refused the key in .env (NVIDIA_API_KEY). Make a new one at build.nvidia.com/settings/api-keys.'
        : `Ollama refused the request (HTTP ${status}). Check OLLAMA_BASE_URL in .env.`,
    )
  }
  if (status === 404 || status === 410) {
    return new HttpError(
      502,
      `The model ${modelId} isn’t available. Set ${setting} in .env to another model (docs/adr/0003).`,
    )
  }
  if (status === 429) {
    return new HttpError(
      503,
      'The free model’s limit was reached (about 40 requests a minute). Wait a minute, then try again.',
    )
  }
  // The request itself was refused: trying the same thing again won't help.
  if (status === 400 || status === 413 || status === 422) {
    return new HttpError(
      502,
      `The model couldn’t take this request (HTTP ${status}). Try a shorter instruction; if it keeps happening, set ${setting} in .env to another model (docs/adr/0003).`,
    )
  }
  return new HttpError(
    503,
    `The model service is busy or failed (HTTP ${status}). Try again in a minute.`,
  )
}
