import { Router } from 'express'
import { disconnectGoogleBodySchema, googlePickerSessionQuerySchema } from '@seo/shared'
import * as controller from '../controllers/google-integration.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const googleIntegrationRouter = Router()

googleIntegrationRouter.get('/callback', (req, res, next) => {
  controller.callback(req, res).catch(next)
})

googleIntegrationRouter.use(requireAuth)

googleIntegrationRouter.get(
  '/connect',
  checkPermissions('integration.google'),
  (req, res, next) => {
    controller.connect(req, res).catch(next)
  },
)

googleIntegrationRouter.get(
  '/status',
  checkPermissions('integration.google'),
  (req, res, next) => {
    controller.status(req, res).catch(next)
  },
)

googleIntegrationRouter.post(
  '/disconnect',
  checkPermissions('integration.google'),
  validate(disconnectGoogleBodySchema),
  (req, res, next) => {
    controller.disconnect(req, res).catch(next)
  },
)

googleIntegrationRouter.get(
  '/gsc/properties',
  checkPermissions('integration.google'),
  (req, res, next) => {
    controller.listProperties(req, res).catch(next)
  },
)

googleIntegrationRouter.get(
  '/analytics/properties',
  checkPermissions('integration.google'),
  (req, res, next) => {
    controller.listGaProperties(req, res).catch(next)
  },
)

googleIntegrationRouter.get(
  '/picker-session',
  checkPermissions('integration.google'),
  validate(googlePickerSessionQuerySchema, 'query'),
  (req, res, next) => {
    controller.pickerSession(req, res).catch(next)
  },
)
