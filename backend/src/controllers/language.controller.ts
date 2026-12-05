import type { Response } from 'express'
import type {
  CreateLanguagePayload,
  EditLanguagePayload,
  GetLanguagesPayload,
  RemoveLanguagePayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as languageService from '../services/language.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  const payload = req.validated as GetLanguagesPayload
  res.json(await languageService.getLanguages(payload))
}

export async function create(req: AuthedRequest, res: Response) {
  const payload = req.validated as CreateLanguagePayload
  const result = await languageService.createLanguage(req.user!.id, payload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  const payload = req.validated as EditLanguagePayload
  res.json(await languageService.editLanguage(req.user!.id, payload))
}

export async function remove(req: AuthedRequest, res: Response) {
  const payload = req.validated as RemoveLanguagePayload
  res.json(await languageService.removeLanguages(req.user!.id, payload))
}
