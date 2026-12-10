import type { NextFunction, Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../lib/errors';
import * as countService from './count.service';

export async function submitCount(req: Request, res: Response, next: NextFunction) {
  try {
    const headerKey = req.headers['idempotency-key'];
    const result = await countService.submitCount(
      req.user!,
      req.body,
      typeof headerKey === 'string' ? headerKey : undefined
    );
    sendSuccess(req, res, result.body, result.fromCache ? 200 : result.statusCode, {
      idempotentReplay: result.fromCache,
    });
  } catch (err) {
    next(err);
  }
}

export async function syncOffline(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await countService.syncOfflineEntries(req.user!, req.body);
    sendSuccess(req, res, result, 200);
  } catch (err) {
    next(err);
  }
}

export async function listCounts(req: Request, res: Response, next: NextFunction) {
  try {
    const { items, pagination } = await countService.listCounts(req.user, req.query as never);
    sendPaginated(req, res, items, pagination);
  } catch (err) {
    next(err);
  }
}

export async function getCountById(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await countService.getCountById(req.user!, String(req.params.entryId));
    sendSuccess(req, res, entry);
  } catch (err) {
    next(err);
  }
}

export async function correctCount(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await countService.correctCount(req.user!, String(req.params.entryId), req.body);
    sendSuccess(req, res, entry);
  } catch (err) {
    next(err);
  }
}

export async function voidCount(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await countService.voidCount(
      req.user!,
      String(req.params.entryId),
      req.body.reason
    );
    sendSuccess(req, res, entry);
  } catch (err) {
    next(err);
  }
}
