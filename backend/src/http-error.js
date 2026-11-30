// An error we raise on purpose, with the status code and a sentence written for the user.
// Example (Step 2): throw new HttpError(413, 'This file is 23.8MB — the limit is 20MB.')
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
