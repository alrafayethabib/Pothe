import type { Request, Response } from 'express';

export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'GEOFENCE_VIOLATION'
  | 'GRACE_WINDOW_EXPIRED'
  | 'CAPACITY_EXCEEDED'
  | 'IDEMPOTENCY_CONFLICT'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: unknown;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function getRequestId(req: Request): string {
  return req.requestId || 'unknown';
}

export function sendSuccess<T>(
  req: Request,
  res: Response,
  data: T,
  statusCode = 200,
  meta?: Record<string, unknown>
): void {
  res.status(statusCode).json({
    success: true,
    data,
    ...(meta ? { meta } : {}),
    requestId: getRequestId(req),
  });
}

export function sendPaginated<T>(
  req: Request,
  res: Response,
  items: T[],
  pagination: PaginationMeta,
  statusCode = 200
): void {
  res.status(statusCode).json({
    success: true,
    data: items,
    meta: { pagination },
    requestId: getRequestId(req),
  });
}
