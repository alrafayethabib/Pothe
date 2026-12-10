import type { NextFunction, Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../lib/errors';
import * as userService from './user.service';

export async function postSession(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.ensureSessionUser(req.user!, req.body);
    sendSuccess(req, res, user, 200);
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.getUserProfile(req.user!.uid);
    sendSuccess(req, res, user, 200);
  } catch (err) {
    next(err);
  }
}

export async function patchMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.updateOwnProfile(req.user!.uid, req.body);
    sendSuccess(req, res, user, 200);
  } catch (err) {
    next(err);
  }
}

export async function createUser(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.createPrivilegedUser(req.user!, req.body);
    sendSuccess(req, res, user, 201);
  } catch (err) {
    next(err);
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const { items, pagination } = await userService.listUsers(req.query as never);
    sendPaginated(req, res, items, pagination);
  } catch (err) {
    next(err);
  }
}

export async function getUserById(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.getUserProfile(String(req.params.id));
    sendSuccess(req, res, user, 200);
  } catch (err) {
    next(err);
  }
}

export async function patchUserStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.updateUserStatus(req.user!, String(req.params.id), req.body);
    sendSuccess(req, res, user, 200);
  } catch (err) {
    next(err);
  }
}
