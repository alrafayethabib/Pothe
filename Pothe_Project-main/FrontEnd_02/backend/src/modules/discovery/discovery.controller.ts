import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../lib/errors';
import * as discoveryService from './discovery.service';

export async function getBusesBehind(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await discoveryService.getBusesBehindPassenger(req.query as never);
    sendSuccess(
      req,
      res,
      {
        mostLikely: result.mostLikely,
        lessLikely: result.lessLikely,
      },
      200,
      result.meta
    );
  } catch (err) {
    next(err);
  }
}

export async function getRecommendedRoutes(req: Request, res: Response, next: NextFunction) {
  try {
    const routes = await discoveryService.getRecommendedRoutes(req.query as never);
    sendSuccess(req, res, routes);
  } catch (err) {
    next(err);
  }
}
