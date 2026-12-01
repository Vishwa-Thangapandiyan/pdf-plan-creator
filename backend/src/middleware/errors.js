import { HttpError } from '../http-error.js'

// The last two pieces of middleware: one for addresses that match no route, and one for
// errors thrown anywhere above (Express 5 passes errors from async routes here by itself).
// Every error reaches the browser as JSON with a sentence a person can act on.

export function notFound(req, res) {
  res.status(404).json({ error: `There’s nothing at ${req.method} ${req.originalUrl}.` })
}

// Errors from express.json() (the body reader) carry a `type`; give each one our own words.
const BODY_ERRORS = {
  'entity.parse.failed': [400, "The request body isn't valid JSON."],
  'entity.too.large': [413, 'The request body is larger than the 1MB limit.'],
  'encoding.unsupported': [415, "The request body's text encoding isn't supported. Send UTF-8."],
}

// Express recognises error handlers by their four arguments, so `next` stays even though it's unused.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Part of the answer has already gone out (a PDF download the browser cancelled, say), so it's
  // too late to send an error; Express's own handler closes the connection.
  if (res.headersSent) return next(err)
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message })
  }
  if (BODY_ERRORS[err.type]) {
    const [status, message] = BODY_ERRORS[err.type]
    return res.status(status).json({ error: message })
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: "The server couldn't read this request." })
  }
  // Anything else is a bug or an outage: log the details, show a calm message.
  console.error(err)
  res.status(500).json({
    error: 'Something went wrong on the server. Your work in the browser is unchanged; try again.',
  })
}
