import type { NextFunction, Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../lib/errors';
import * as complaintService from './complaint.service';

export async function submitComplaint(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await complaintService.submitComplaint(req.user!, req.body);
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function listComplaints(req: Request, res: Response, next: NextFunction) {
  try {
    const { items, pagination } = await complaintService.listComplaints(
      req.user!,
      req.query as never
    );
    sendPaginated(req, res, items, pagination);
  } catch (err) {
    next(err);
  }
}

export async function getComplaintById(req: Request, res: Response, next: NextFunction) {
  try {
    const item = await complaintService.getComplaintById(req.user!, String(req.params.id));
    sendSuccess(req, res, item);
  } catch (err) {
    next(err);
  }
}

export async function updateComplaintStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await complaintService.updateComplaintStatus(
      req.user!,
      String(req.params.id),
      req.body
    );
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
}
