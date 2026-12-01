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

const TWO_MINUTES = 120_000

export function createChat(settings, { fetchImpl = fetch, timeoutMs = TWO_MINUTES } = {}) {
  const { provider, baseUrl, modelId, apiKey } = settings
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`

  return async function chat({ messages, tools, maxTokens = 2048, temperature }) {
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
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (err) {
      throw notAnswered(err, provider, url, timeoutMs)
    }

    const reply = await res.json().catch(() => null)
    if (!res.ok) throw refused(res.status, modelId)

    const choice = reply?.choices?.[0]
    if (!choice?.message) {
      throw new HttpError(502, 'The model sent a reply we couldn’t read. Try again.')
    }
    return { message: choice.message, finishReason: choice.finish_reason, usage: reply.usage }
  }
}

// The request never got an answer: a timeout, or the service couldn't be reached.
function notAnswered(err, provider, url, timeoutMs) {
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
function refused(status, modelId) {
  if (status === 401 || status === 403) {
    return new HttpError(
      502,
      'NVIDIA refused the key in .env (NVIDIA_API_KEY). Make a new one at build.nvidia.com/settings/api-keys.',
    )
  }
  if (status === 404 || status === 410) {
    return new HttpError(
      502,
      `The model ${modelId} isn’t available. Set MODEL_ID in .env to another model (docs/adr/0003).`,
    )
  }
  if (status === 429) {
    return new HttpError(
      503,
      'The free model’s limit was reached (about 40 requests a minute). Wait a minute, then try again.',
    )
  }
  return new HttpError(
    503,
    `The model service is busy or failed (HTTP ${status}). Try again in a minute.`,
  )
}
