import type { Response } from 'express'
import type {
  CreateProjectPayload,
  EditProjectPayload,
  GetProjectsPayload,
  RemoveProjectPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as projectService from '../services/project.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  const payload = req.validated as GetProjectsPayload
  res.json(await projectService.getProjects(req.user!.id, payload))
}

export async function getAssignable(req: AuthedRequest, res: Response) {
  res.json(await projectService.getAssignableProjects(req.user!.id))
}

export async function getOne(req: AuthedRequest, res: Response) {
  const { id } = req.validated as { id: string }
  res.json(await projectService.getProject(req.user!.id, id))
}

export async function create(req: AuthedRequest, res: Response) {
  const payload = req.validated as CreateProjectPayload
  const result = await projectService.createProject(req.user!.id, payload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  const payload = req.validated as EditProjectPayload
  res.json(await projectService.editProject(req.user!.id, payload))
}

export async function remove(req: AuthedRequest, res: Response) {
  const payload = req.validated as RemoveProjectPayload
  res.json(await projectService.removeProject(req.user!.id, payload))
}
