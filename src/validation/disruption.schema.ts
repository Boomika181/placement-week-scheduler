import { z } from 'zod';
import { DisruptionType, DisruptionStatus } from '../types/domain';

export const DisruptionTypeEnum = z.nativeEnum(DisruptionType);
export const DisruptionStatusEnum = z.nativeEnum(DisruptionStatus);

export const DisruptionSchema = z.object({
  id: z.string().uuid().optional(),
  type: DisruptionTypeEnum,
  entityId: z.string().optional(),
  delayMinutes: z.number().int().min(1).max(360).optional(),
  day: z.number().int().min(1).max(4).optional(),
  startTime: z.string().datetime().or(z.date()).optional(),
  endTime: z.string().datetime().or(z.date()).optional(),
  details: z.string().max(500).optional(),
  status: DisruptionStatusEnum.default(DisruptionStatus.PENDING),
});

export const CreateDisruptionSchema = z.object({
  type: DisruptionTypeEnum,
  entityId: z.string().min(1, 'Target entity ID is required').optional(),
  delayMinutes: z.number().int().min(1).max(360).optional(),
  day: z.number().int().min(1).max(4).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  details: z.string().max(500).optional(),
});
