import type { NextFunction, Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../lib/errors';
import * as assignmentService from './assignment.service';

export async function getMyAssignment(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await assignmentService.getMyAssignment(req.user!.uid);
    sendSuccess(req, res, data);
  } catch (err) {
    next(err);
  }
}

export async function listAssignments(req: Request, res: Response, next: NextFunction) {
  try {
    const { items, pagination } = await assignmentService.listAssignments(req.query as never);
    sendPaginated(req, res, items, pagination);
  } catch (err) {
    next(err);
  }
}

export async function createAssignment(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await assignmentService.createAssignment(req.body);
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateAssignment(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await assignmentService.updateAssignment(String(req.params.id), req.body);
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
}
