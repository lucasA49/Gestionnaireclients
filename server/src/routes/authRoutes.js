import { Router } from 'express'
import { authController as c } from '../controllers/authController.js'
import { requireAuth } from '../middlewares/auth.js'
import { loginLimiter, forgotLimiter, tokenLimiter } from '../middlewares/rateLimit.js'

const router = Router()

// Publiques (limitées en nombre de tentatives)
router.post('/login', loginLimiter, c.login)
router.post('/forgot-password', forgotLimiter, c.forgotPassword)
router.post('/check-token', tokenLimiter, c.checkToken)
router.post('/reset-password', tokenLimiter, c.resetPassword)

// Utilisateur connecté
router.post('/logout', c.logout)
router.get('/me', requireAuth, c.me)
router.put('/me', requireAuth, c.updateMe)
router.post('/change-password', requireAuth, loginLimiter, c.changePassword)

export default router
