import { Router } from 'express'
import {
  createLanguageBodySchema,
  editLanguageBodySchema,
  getLanguagesQuerySchema,
  removeLanguageBodySchema,
} from '@seo/shared'
import * as languageController from '../controllers/language.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const languageRouter = Router()

languageRouter.use(requireAuth)

languageRouter.get(
  '/get',
  checkPermissions('language.get'),
  validate(getLanguagesQuerySchema, 'query'),
  (req, res, next) => {
    languageController.getList(req, res).catch(next)
  },
)

languageRouter.post(
  '/create',
  checkPermissions('language.create'),
  validate(createLanguageBodySchema),
  (req, res, next) => {
    languageController.create(req, res).catch(next)
  },
)

languageRouter.post(
  '/edit',
  checkPermissions('language.edit'),
  validate(editLanguageBodySchema),
  (req, res, next) => {
    languageController.edit(req, res).catch(next)
  },
)

languageRouter.post(
  '/remove',
  checkPermissions('language.remove'),
  validate(removeLanguageBodySchema),
  (req, res, next) => {
    languageController.remove(req, res).catch(next)
  },
)
