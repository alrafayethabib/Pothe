import type { NextFunction, Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../lib/errors';
import * as busService from './bus.service';

export async function listBuses(req: Request, res: Response, next: NextFunction) {
  try {
    const { items, pagination } = await busService.listBuses(req.user!, req.query as never);
    sendPaginated(req, res, items, pagination);
  } catch (err) {
    next(err);
  }
}

export async function getBusDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const detail = await busService.getBusDetail(String(req.params.busId), req.user);
    sendSuccess(req, res, detail);
  } catch (err) {
    next(err);
  }
}

export async function createBus(req: Request, res: Response, next: NextFunction) {
  try {
    const bus = await busService.createBus(req.body);
    sendSuccess(req, res, bus, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateBus(req: Request, res: Response, next: NextFunction) {
  try {
    const bus = await busService.updateBus(req.user!, String(req.params.busId), req.body);
    sendSuccess(req, res, bus);
  } catch (err) {
    next(err);
  }
}
