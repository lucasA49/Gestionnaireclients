import { Router } from 'express'
import { quoteController as c } from '../controllers/quoteController.js'

const router = Router()

router.get('/', c.list)
router.post('/', c.create)
router.get('/:id', c.show)
router.put('/:id', c.update)
router.delete('/:id', c.remove)
router.patch('/:id/status', c.setStatus)
router.post('/:id/duplicate', c.duplicate)
router.get('/:id/pdf', c.pdf)
router.post('/:id/send', c.send)

export default router
