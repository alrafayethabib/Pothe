import type { NextFunction, Request, Response } from 'express';
import { USER_ROLES, type UserRole } from '../config/constants';
import { getFirebaseAuth } from '../config/firebase';
import { AppError } from '../lib/errors';
import { UserModel } from '../models';

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  role: UserRole | null;
  company?: string;
  name?: string;
  phone?: string;
  status?: 'active' | 'warned' | 'suspended';
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
    requestId?: string;
  }
}

export interface AuthenticateOptions {
  allowMissingRole?: boolean;
  optional?: boolean;
}

export function authenticate(options: AuthenticateOptions = {}) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        if (options.optional) {
          return next();
        }
        return next(new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header'));
      }

      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        if (options.optional) {
          return next();
        }
        return next(new AppError(401, 'UNAUTHORIZED', 'Empty bearer token'));
      }

      let decoded: Awaited<ReturnType<ReturnType<typeof getFirebaseAuth>['verifyIdToken']>>;
      try {
        decoded = await getFirebaseAuth().verifyIdToken(token, true);
      } catch {
        return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired Firebase ID token'));
      }

      const rawClaimRole = decoded.role as unknown;
      const isValidRole =
        typeof rawClaimRole === 'string' &&
        (USER_ROLES as readonly string[]).includes(rawClaimRole);

      const claimRole: UserRole | null = isValidRole ? (rawClaimRole as UserRole) : null;

      if (!claimRole && !options.allowMissingRole) {
        return next(
          new AppError(
            403,
            'FORBIDDEN',
            'User account has no valid role claim assigned. Initialize session or contact government administrator.'
          )
        );
      }

      const dbUser = await UserModel.findOne(
        { firebaseUid: decoded.uid },
        { status: 1, company: 1, name: 1, phone: 1 }
      ).lean();

      if (dbUser?.status === 'suspended') {
        return next(new AppError(403, 'FORBIDDEN', 'Account is suspended'));
      }

      req.user = {
        uid: decoded.uid,
        email: decoded.email,
        role: claimRole,
        company:
          dbUser?.company ?? (typeof decoded.company === 'string' ? decoded.company : undefined),
        name: dbUser?.name ?? (typeof decoded.name === 'string' ? decoded.name : undefined),
        phone: dbUser?.phone ?? decoded.phone_number,
        status: dbUser?.status ?? 'active',
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !req.user.role) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role '${req.user.role}' is not permitted to perform this action`
        )
      );
    }

    next();
  };
}
