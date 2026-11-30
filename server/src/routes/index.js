import { Router } from 'express'
import clientRoutes from './clientRoutes.js'

const router = Router()

router.get('/health', (req, res) => res.json({ status: 'ok' }))
router.use('/clients', clientRoutes)

export default router
