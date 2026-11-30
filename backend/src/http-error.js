// An error we raise on purpose, with the status code and a sentence written for the user.
// Example (Step 2): throw new HttpError(413, 'This file is 7.2MB — the limit is 5MB.')
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
