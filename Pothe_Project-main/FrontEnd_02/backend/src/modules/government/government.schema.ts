import { z } from 'zod';
import { REPORT_PERIODS } from '../../config/constants';
import { paginationQuerySchema } from '../../lib/pagination';

export const demandReportQuerySchema = z.object({
  period: z.enum(REPORT_PERIODS).default('weekly'),
  routeId: z.string().optional(),
  checkpointId: z.string().optional(),
});

export const auditLogsQuerySchema = paginationQuerySchema.extend({
  action: z.string().optional(),
  targetType: z.enum(['count', 'complaint', 'user']).optional(),
  actorUid: z.string().optional(),
});

export const exportReportQuerySchema = z.object({
  type: z.enum(['demand', 'complaints', 'operators']).default('demand'),
  period: z.enum(REPORT_PERIODS).default('weekly'),
  format: z.enum(['json', 'csv']).default('json'),
});

export const govAlertSchema = z.object({
  routeId: z.string().min(1),
  type: z.enum(['traffic_delay', 'system_alert']).default('traffic_delay'),
  title: z.string().min(3).max(120),
  titleBn: z.string().min(3).max(120).optional(),
  message: z.string().min(5).max(500),
  messageBn: z.string().min(5).max(500).optional(),
  etaPill: z.string().max(40).optional(),
});
