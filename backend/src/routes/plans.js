import { Router } from 'express'
import multer from 'multer'
import { HttpError } from '../http-error.js'
import { checkPdf, createPdfStore, tooBigMessage } from '../pdf-files.js'

const NAME_MAX = 120 // matches the check on plans.name in backend/migrations/001_plans_and_icons.sql

// The plans API. Step 2 builds it one route at a time; see docs/learn/API.md.
export function plansRouter({ db, uploadDir, maxUploadMb }) {
  const router = Router()
  const pdfs = createPdfStore(uploadDir)

  // multer reads multipart/form-data (a form with a file). It keeps the file in memory, so we
  // can check it before anything is written to disk, and stops reading past the size limit.
  const readUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: Math.floor(maxUploadMb * 1024 * 1024), files: 1, fields: 10 },
  }).single('pdf')

  // Runs multer and turns its errors into messages a person can act on.
  function receivePdf(req, res, next) {
    readUpload(req, res, (err) => {
      if (!err) return next()
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new HttpError(413, tooBigMessage(req.headers['content-length'], maxUploadMb)))
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
        return next(new HttpError(400, 'Send one PDF, in the form field "pdf".'))
      }
      // Anything else here means the form itself was cut off or malformed.
      next(new HttpError(400, 'The upload was cut off or couldn’t be read. Try again.'))
    })
  }

  // POST /api/plans: a form with the PDF (field "pdf") and the plan's name (field "name").
  // Checks both, saves the file exactly as sent, then adds the plan to the database.
  router.post('/plans', receivePdf, async (req, res) => {
    checkPdf(req.file)
    const name = checkName(req.body?.name)

    const fileName = await pdfs.save(req.file.buffer)
    let plan
    try {
      const { rows } = await db.query(
        'INSERT INTO plans (name, pdf_file_path) VALUES ($1, $2) RETURNING *',
        [name, fileName],
      )
      plan = rows[0]
    } catch (err) {
      await pdfs.remove(fileName) // no plan, so don't keep its file
      throw err
    }
    res.status(201).location(`/api/plans/${plan.id}`).json(planJson(plan, []))
  })

  return router
}

function checkName(raw) {
  const name = typeof raw === 'string' ? raw.trim() : ''
  if (!name) throw new HttpError(400, 'Give the plan a name.')
  const length = [...name].length // counts characters, as Postgres does (an emoji is one)
  if (length > NAME_MAX) {
    throw new HttpError(
      400,
      `Keep the name to ${NAME_MAX} characters or fewer (this one has ${length}).`,
    )
  }
  return name
}

// What the API sends for a plan. The file's place on the server stays private; the browser
// gets the address to load the PDF from instead.
function planJson(row, icons) {
  return {
    id: row.id,
    name: row.name,
    pdf_url: `/api/plans/${row.id}/pdf`,
    created_at: row.created_at,
    updated_at: row.updated_at,
    icons,
  }
}
