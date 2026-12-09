import { Router } from 'express'
import { readFile } from 'node:fs/promises'
import multer from 'multer'
import { HttpError } from '../http-error.js'
import { checkPdf, countPages, createPdfStore, tooBigMessage } from '../pdf-files.js'
import { checkAgentRequest, checkName, checkSave, planIdFrom } from '../plan-input.js'
import { createPlanStore } from '../plan-store.js'
import { createIconTypeStore } from '../icon-type-store.js'
import { readAllLabels, readLabels, readPage } from '../pages/read-page.js'
import { TURN_LIMIT, runAgent } from '../agent/loop.js'
import { roomLabels } from '../agent/rooms.js'
import { exportPdf } from '../export-pdf.js'
import { symbolsOf } from '../icon-pictures.js'

// The sample plans behind "Or try it on a sample plan first" (samples/README.md):
//   online: a real plan from Wikimedia Commons, as the spec asks ("Use any 2D Home plan from
//           online"); the one the dashboard offers
//   drawn:  our two pages drawn to IS 962 (samples/make-sample-pdf.mjs), with text the agent
//           can read; the tests use it
const SAMPLES = {
  online: { file: 'commons-2bhk.pdf', name: '2BHK bungalow (sample)' },
  drawn: { file: '2bhk-sample.pdf', name: '2BHK Residence (sample)' },
}
const sampleFile = (file) => new URL(`../../../samples/${file}`, import.meta.url)

// The plans API: every route, its fields and its errors are listed in docs/learn/API.md.
// Each route checks its input (plan-input.js), then calls the store (plan-store.js, the SQL)
// and the PDF files (pdf-files.js).
// `chat` is the model (src/model/chat.js); without one, the agent route says it isn't set up.
// `sprite` is the path of icons.svg, the icon pictures the exported PDF is drawn with.
export function plansRouter({ db, uploadDir, maxUploadMb, chat = null, sprite }) {
  const router = Router()
  const plans = createPlanStore(db)
  const iconTypes = createIconTypeStore(db)
  const pdfs = createPdfStore(uploadDir)

  // multer reads multipart/form-data (a form with a file). It keeps the file in memory, so we
  // can check it before anything is written to disk, and stops reading past the size limit.
  const readUpload = multer({
    storage: multer.memoryStorage(),
    // One file, a few small fields (the name is at most 120 characters, so 10KB is plenty).
    limits: {
      fileSize: Math.floor(maxUploadMb * 1024 * 1024),
      files: 1,
      fields: 10,
      fieldSize: 10_000,
    },
  }).single('pdf')

  // Runs multer and turns its errors into messages a person can act on.
  function receivePdf(req, res, next) {
    readUpload(req, res, (err) => {
      if (!err) return next()
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new HttpError(413, tooBigMessage(req.headers['content-length'], maxUploadMb)))
      }
      const message = UPLOAD_ERRORS[err.code]
      if (message) return next(new HttpError(400, message))
      // Anything else here means the form itself was cut off or malformed.
      next(new HttpError(400, 'The upload was cut off or couldn’t be read. Try again.'))
    })
  }

  // Saves the PDF, then adds the plan. If the database refuses, the file is removed again,
  // so there's never a file without a plan.
  async function createPlan(name, pdfBuffer, pageCount) {
    const pdfFileName = await pdfs.save(pdfBuffer)
    try {
      return await plans.create({ name, pdfFileName, pageCount })
    } catch (err) {
      await pdfs.remove(pdfFileName).catch((removeErr) => {
        console.error(`Couldn't remove ${pdfFileName} after a failed upload:`, removeErr.message)
      })
      throw err // the database error is the one to report
    }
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
    const pageCount = await checkPdf(req.file)
    const name = checkName(req.body?.name)
    sendCreated(res, await createPlan(name, req.file.buffer, pageCount))
  })

  // POST /api/plans/sample: a new plan from a sample PDF, for trying the app without a PDF
  // of your own. { "sample": "drawn" } picks the drawn one; the online plan otherwise. Each call
  // makes a new plan with its own copy of the file, so deleting it (or editing it) never
  // affects the sample itself.
  router.post('/plans/sample', async (req, res) => {
    const { sample = 'online' } = req.body ?? {}
    if (!Object.hasOwn(SAMPLES, sample)) {
      throw new HttpError(
        400,
        `There’s no sample called ${JSON.stringify(sample)}. Use "online" or "drawn".`,
      )
    }
    const { file, name } = SAMPLES[sample]
    const pdf = await readFile(sampleFile(file))
    sendCreated(res, await createPlan(name, pdf, await countPages(pdf)))
  })

  // GET /api/plans/:id: one plan with all its icons (opening it in the editor).
  router.get('/plans/:id', async (req, res) => {
    const plan = await plans.get(idOf(req))
    if (!plan) throw noSuchPlan(req.params.id)
    res.json(plan)
  })

  // GET /api/plans/:id/pdf: the plan's original PDF, byte for byte.
  router.get('/plans/:id/pdf', async (req, res, next) => {
    const row = await plans.stored(idOf(req))
    if (!row) throw noSuchPlan(req.params.id)
    const options = { headers: { 'Content-Type': 'application/pdf' } }
    res.sendFile(pdfs.pathOf(row.pdf_file_path), options, (err) => {
      // No error, or the browser stopped the download partway (nothing left to answer).
      if (!err || res.headersSent) return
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
    const stored = await plans.stored(id)
    if (!stored) throw noSuchPlan(req.params.id)
    // Icons are checked against this plan's pages: an icon on page 5 of a 2-page plan is refused.
    const checked = checkSave(req.body, {
      pageCount: stored.page_count,
      iconTypes: await iconTypes.keys(), // the 22 and your own
    })
    const plan = await plans.save(id, checked)
    if (!plan) throw noSuchPlan(req.params.id) // deleted in the moment between the two queries
    res.json(plan)
  })

  // PATCH /api/plans/:id: rename only, { "name": "..." }. The icons are left as they are, so a
  // rename from the dashboard can't undo a save made in the editor meanwhile.
  router.patch('/plans/:id', async (req, res) => {
    const plan = await plans.rename(idOf(req), checkName(req.body?.name))
    if (!plan) throw noSuchPlan(req.params.id)
    res.json(plan)
  })

  // GET /api/plans/:id/export: a new copy of the PDF with the saved icons drawn on (#24). Made
  // fresh each time; the stored PDF is only read. Downloads as "<plan name> with icons.pdf".
  let symbols = null // the sprite's shapes, read once
  router.get('/plans/:id/export', async (req, res) => {
    const id = idOf(req)
    const [plan, row] = await Promise.all([plans.get(id), plans.stored(id)])
    if (!plan || !row) throw noSuchPlan(req.params.id)
    let original
    try {
      original = await readFile(pdfs.pathOf(row.pdf_file_path))
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
      const message = `The PDF for plan ${row.id} is missing from the server. Upload it again as a new plan.`
      throw new HttpError(404, message)
    }
    symbols ??= symbolsOf(await readFile(sprite, 'utf8'))
    const own = Object.fromEntries((await iconTypes.own()).map((type) => [type.key, type]))
    let bytes
    try {
      bytes = await exportPdf(original, plan.icons, { symbols, own })
    } catch (err) {
      console.error(`Couldn't export plan ${id}:`, err.message)
      throw new HttpError(
        422,
        'This plan’s PDF couldn’t be copied with its icons. The plan itself is fine and still opens in the editor.',
      )
    }
    // characters a file name can't have become dashes ("A/B" → "A-B with icons.pdf")
    res.attachment(`${plan.name.replace(/[\\/:*?"<>|]+/g, '-')} with icons.pdf`)
    res.send(Buffer.from(bytes))
  })

  // GET /api/plans/:id/pages/:page/labels: the text printed on one page, with where it sits
  // (percent, as the agent is given it). The Agent tab lists these as the rooms it can name.
  router.get('/plans/:id/pages/:page/labels', async (req, res) => {
    const row = await plans.stored(idOf(req))
    if (!row) throw noSuchPlan(req.params.id)
    const page = Number(req.params.page)
    if (!/^[1-9]\d{0,4}$/.test(req.params.page) || page > row.page_count) {
      const pages = row.page_count === 1 ? 'only page 1' : `pages 1 to ${row.page_count}`
      throw new HttpError(404, `That page isn’t in this plan. It has ${pages}.`)
    }
    const pdf = await readFile(pdfs.pathOf(row.pdf_file_path))
    const labels = await readLabels(pdf, page)
    // labels: all the text, as the agent reads it. rooms: the ones the agent may place icons in.
    res.json({ labels, rooms: roomLabels(labels) })
  })

  // POST /api/plans/:id/agent: { page, instruction } → suggested icons on any page of the plan
  // (starting from `page`, the one on screen), or a question. Nothing is saved: the person accepts or rejects each suggestion in the editor.
  router.post('/plans/:id/agent', async (req, res) => {
    const row = await plans.stored(idOf(req))
    if (!row) throw noSuchPlan(req.params.id)
    const known = await iconTypes.keys()
    const { page, instruction, followUp } = checkAgentRequest(req.body, {
      pageCount: row.page_count,
      iconTypes: known,
    })
    if (!chat) throw new HttpError(503, 'The agent isn’t set up on this server.')

    // Stop in the browser (or leaving the page) closes the request; stop the model calls too, so
    // a cancelled run doesn't keep using the free quota. 'close' also fires after a normal
    // answer, when there's nothing left to stop.
    const stop = new AbortController()
    res.on('close', () => res.writableFinished || stop.abort())

    const pdf = await readFile(pdfs.pathOf(row.pdf_file_path))
    // The page on screen as a picture; every page's labels; other pictures only if it asks.
    const { image } = await readPage(pdf, page)
    const result = await runAgent({
      chat,
      image,
      labelsOfEach: await readAllLabels(pdf),
      pageNumber: page,
      lookAt: async (number) => (await readPage(pdf, number)).image,
      instruction,
      followUp,
      iconTypes: known,
      // the agent can make an icon type when none fits ("a piano"); it's saved straight away
      makeIconType: (label, short) => iconTypes.make(label, short),
      signal: stop.signal,
    })
    res.json({
      suggestions: result.suggestions,
      question: result.question,
      answers: result.answers,
      reply: result.reply,
      new_icon_types: result.newIconTypes, // the editor adds these to the palette
      stopped_at_limit: result.stoppedAtLimit,
      turn_limit: TURN_LIMIT,
    })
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

// multer's other refusals, in words. Anything not listed means the form was cut off or malformed.
const UPLOAD_ERRORS = {
  LIMIT_UNEXPECTED_FILE: 'Send one PDF, in the form field "pdf".',
  LIMIT_FILE_COUNT: 'Send one PDF, in the form field "pdf".',
  LIMIT_FIELD_VALUE:
    'A form field is too long. Send the plan\'s "name" (up to 120 characters) and the "pdf".',
  LIMIT_FIELD_KEY:
    'A form field is too long. Send the plan\'s "name" (up to 120 characters) and the "pdf".',
  LIMIT_FIELD_COUNT: 'The form has too many fields. Send just "name" and "pdf".',
  LIMIT_PART_COUNT: 'The form has too many fields. Send just "name" and "pdf".',
}

function sendCreated(res, plan) {
  res.status(201).location(`/api/plans/${plan.id}`).json(plan)
}

function noSuchPlan(id) {
  return new HttpError(404, `There’s no plan ${id}. It may have been deleted.`)
}
