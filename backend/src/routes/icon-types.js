import { Router } from 'express'
import { createIconTypeStore } from '../icon-type-store.js'

// Icon types of your own (#29); the 22 built-in ones are in the code (src/icon-types.js) and
// never change while the app runs. Every route and error is listed in docs/learn/API.md.
export function iconTypesRouter({ db }) {
  const router = Router()
  const types = createIconTypeStore(db)

  // GET /api/icon-types: your own icon types, the oldest first.
  router.get('/icon-types', async (req, res) => {
    res.json({ icon_types: await types.own() })
  })

  // POST /api/icon-types: { "label": "Piano", "short": "PNO" } (short is optional).
  // 201 with the new type; 200 with the existing one when the name is taken ("piano", "Sofa").
  router.post('/icon-types', async (req, res) => {
    const { type, made } = await types.make(req.body?.label, req.body?.short)
    res.status(made ? 201 : 200).json({ icon_type: type, made })
  })

  // DELETE /api/icon-types/:key: only your own, and only while no plan uses it.
  router.delete('/icon-types/:key', async (req, res) => {
    await types.remove(req.params.key)
    res.status(204).end()
  })

  return router
}
