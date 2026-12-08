import type { Response } from 'express'
import type {
  CreateGoalPayload,
  EditGoalPayload,
  GetGoalsPayload,
  GetGoalsProgressPayload,
  RemoveGoalPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/goal.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getGoals(req.user!.id, req.validated as GetGoalsPayload))
}

export async function getProgress(req: AuthedRequest, res: Response) {
  res.json(await service.getGoalsProgress(req.user!.id, req.validated as GetGoalsProgressPayload))
}

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createGoal(req.user!.id, req.validated as CreateGoalPayload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  res.json(await service.editGoal(req.user!.id, req.validated as EditGoalPayload))
}

export async function remove(req: AuthedRequest, res: Response) {
  res.json(await service.removeGoal(req.user!.id, req.validated as RemoveGoalPayload))
}
