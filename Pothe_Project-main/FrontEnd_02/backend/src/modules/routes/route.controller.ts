import type { NextFunction, Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../lib/errors';
import * as routeService from './route.service';

export async function listRoutes(req: Request, res: Response, next: NextFunction) {
  try {
    const { items, pagination } = await routeService.listRoutes(req.query as never);
    sendPaginated(req, res, items, pagination);
  } catch (err) {
    next(err);
  }
}

export async function getRouteById(req: Request, res: Response, next: NextFunction) {
  try {
    const route = await routeService.getRouteById(String(req.params.routeId));
    sendSuccess(req, res, route);
  } catch (err) {
    next(err);
  }
}

export async function getRouteCheckpoints(req: Request, res: Response, next: NextFunction) {
  try {
    const checkpoints = await routeService.getRouteCheckpoints(String(req.params.routeId));
    sendSuccess(req, res, checkpoints);
  } catch (err) {
    next(err);
  }
}

export async function createRoute(req: Request, res: Response, next: NextFunction) {
  try {
    const route = await routeService.createRoute(req.body);
    sendSuccess(req, res, route, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateRoute(req: Request, res: Response, next: NextFunction) {
  try {
    const route = await routeService.updateRoute(String(req.params.routeId), req.body);
    sendSuccess(req, res, route);
  } catch (err) {
    next(err);
  }
}

export async function deleteRoute(req: Request, res: Response, next: NextFunction) {
  try {
    const route = await routeService.deactivateRoute(String(req.params.routeId));
    sendSuccess(req, res, route);
  } catch (err) {
    next(err);
  }
}
