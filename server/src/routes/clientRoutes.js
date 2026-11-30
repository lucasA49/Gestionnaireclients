import { Router } from 'express'
import { clientController as c } from '../controllers/clientController.js'

const router = Router()

router.get('/', c.list)
router.post('/', c.create)
router.get('/:id', c.show)
router.put('/:id', c.update)
router.delete('/:id', c.remove)
router.get('/:id/interactions', c.listInteractions)
router.post('/:id/interactions', c.addInteraction)

export default router
