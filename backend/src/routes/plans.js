import { Router } from 'express'
import multer from 'multer'
import { HttpError } from '../http-error.js'
import { checkPdf, createPdfStore, tooBigMessage } from '../pdf-files.js'
import { checkName, checkSave, planIdFrom } from '../plan-input.js'
import { createPlanStore } from '../plan-store.js'

// The plans API: every route, its fields and its errors are listed in docs/learn/API.md.
// Each route checks its input (plan-input.js), then calls the store (plan-store.js, the SQL)
// and the PDF files (pdf-files.js).
export function plansRouter({ db, uploadDir, maxUploadMb }) {
  const router = Router()
  const plans = createPlanStore(db)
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

  // The plan id from the address (/api/plans/7), or a 404 if there can't be such a plan.
  function idOf(req) {
    const id = planIdFrom(req.params.id)
    if (id === null) throw noSuchPlan(req.params.id)
    return id
  }

  // GET /api/plans: every plan, the most recently saved first (the dashboard).
  router.get('/plans', async (req, res) => {
    res.json(await plans.list())
  })

  // POST /api/plans: a form with the PDF (field "pdf") and the plan's name (field "name").
  // Checks both, saves the file exactly as sent, then adds the plan to the database.
  router.post('/plans', receivePdf, async (req, res) => {
    checkPdf(req.file)
    const name = checkName(req.body?.name)

    const pdfFileName = await pdfs.save(req.file.buffer)
    let plan
    try {
      plan = await plans.create({ name, pdfFileName })
    } catch (err) {
      await pdfs.remove(pdfFileName) // no plan, so don't keep its file
      throw err
    }
    res.status(201).location(`/api/plans/${plan.id}`).json(plan)
  })

  // GET /api/plans/:id: one plan with all its icons (opening it in the editor).
  router.get('/plans/:id', async (req, res) => {
    const plan = await plans.get(idOf(req))
    if (!plan) throw noSuchPlan(req.params.id)
    res.json(plan)
  })

  // GET /api/plans/:id/pdf: the plan's original PDF, byte for byte.
  router.get('/plans/:id/pdf', async (req, res, next) => {
    const row = await plans.row(idOf(req))
    if (!row) throw noSuchPlan(req.params.id)
    const options = { headers: { 'Content-Type': 'application/pdf' } }
    res.sendFile(pdfs.pathOf(row.pdf_file_path), options, (err) => {
      if (!err) return
      if (err.code === 'ENOENT') {
        const message = `The PDF for plan ${row.id} is missing from the server. Upload it again as a new plan.`
        return next(new HttpError(404, message))
      }
      next(err)
    })
  })

  // PUT /api/plans/:id: save the plan's name and all its icons (replacing the ones stored).
  router.put('/plans/:id', async (req, res) => {
    const id = idOf(req)
    const plan = await plans.save(id, checkSave(req.body))
    if (!plan) throw noSuchPlan(req.params.id)
    res.json(plan)
  })

  // DELETE /api/plans/:id: the plan, its icons and its PDF file.
  router.delete('/plans/:id', async (req, res) => {
    const pdfFileName = await plans.remove(idOf(req))
    if (pdfFileName === null) throw noSuchPlan(req.params.id)
    // The plan is gone either way; a file that can't be removed is logged, not shown as a failure.
    await pdfs.remove(pdfFileName).catch((err) => {
      console.error(`Plan ${req.params.id} was deleted, but its PDF wasn't:`, err.message)
    })
    res.status(204).end()
  })

  return router
}

function noSuchPlan(id) {
  return new HttpError(404, `There's no plan ${id}. It may have been deleted.`)
}
