// The last two pieces of middleware: one for addresses that match no route,
// and one for errors thrown anywhere above (Express 5 passes errors from async routes here by itself).
// Every error reaches the browser as JSON with a sentence a person can act on.

export function notFound(req, res) {
  res.status(404).json({ error: `There's nothing at ${req.method} ${req.originalUrl}.` });
}

// Express recognises error handlers by their four arguments, so `next` stays even though it's unused.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // express.json() couldn't read the body: say so plainly instead of echoing the parser's message.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: "The request body isn't valid JSON." });
  }
  // Errors we raise on purpose carry a status (400, 413…) and a message meant for the user.
  if (err.status && err.status < 500 && err.expose !== false) {
    return res.status(err.status).json({ error: err.message });
  }
  // Anything else is a bug or an outage: log the details, show a calm message.
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Your work in the browser is unchanged; try again.' });
}
