import { Router } from 'express'
import { userController as c } from '../controllers/userController.js'
import { requireAdmin } from '../middlewares/auth.js'

const router = Router()

router.use(requireAdmin)
router.get('/', c.list)
router.post('/', c.create)
router.put('/:id', c.update)
router.post('/:id/password-link', c.sendPasswordLink)
router.delete('/:id', c.remove)

export default router
