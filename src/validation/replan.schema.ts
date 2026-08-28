import { z } from 'zod';
import { ChangeType } from '../types/domain';

export const ChangeTypeEnum = z.nativeEnum(ChangeType);

export const ExecuteReplanSchema = z.object({
  disruptionId: z.string().uuid().optional(),
  freezeCompleted: z.boolean().default(true),
  preserveTimeSlots: z.boolean().default(true),
});

export const ScheduleChangeSchema = z.object({
  id: z.string().uuid().optional(),
  replanEventId: z.string().uuid(),
  interviewId: z.string().uuid(),
  changeType: ChangeTypeEnum,
  beforeState: z.record(z.string(), z.any()),
  afterState: z.record(z.string(), z.any()),
  reason: z.string().min(3),
});
