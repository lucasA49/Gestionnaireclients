import { Router } from 'express'
import { contactController as c } from '../controllers/contactController.js'

const router = Router()

router.get('/', c.list)
router.post('/', c.create)
router.get('/follow-ups', c.followUps)
router.post('/import', c.import)
router.get('/:id', c.show)
router.put('/:id', c.update)
router.delete('/:id', c.remove)
router.post('/:id/convert', c.convert)
router.get('/:id/interactions', c.listInteractions)
router.post('/:id/interactions', c.addInteraction)

export default router
