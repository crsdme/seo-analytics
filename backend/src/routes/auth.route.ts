import { Router } from 'express'
import { loginBodySchema, refreshTokenBodySchema } from '@seo/shared'
import * as authController from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const authRouter = Router()

authRouter.post('/login', validate(loginBodySchema), (req, res, next) => {
  authController.login(req, res).catch(next)
})

authRouter.post('/refresh', (req, res, next) => {
  authController.refresh(req, res).catch(next)
})

authRouter.post('/logout', (req, res, next) => {
  authController.logout(req, res).catch(next)
})

authRouter.post('/token', validate(loginBodySchema), (req, res, next) => {
  authController.tokenLogin(req, res).catch(next)
})

authRouter.post('/token/refresh', validate(refreshTokenBodySchema), (req, res, next) => {
  authController.tokenRefresh(req, res).catch(next)
})

authRouter.get('/me', requireAuth, (req, res, next) => {
  authController.me(req, res).catch(next)
})
